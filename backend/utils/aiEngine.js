const mongoose = require("mongoose");
const Sale = require("../models/Sale");
const Product = require("../models/Product");

const ObjectId = mongoose.Types.ObjectId;

/**
 * Statistical AI engine for RetailMind.
 *
 * These are transparent, explainable heuristics (moving averages, trend
 * ratios, z-scores) computed directly from real Sale/Product data - not a
 * trained ML model, and not fabricated numbers. This is a reasonable,
 * honest baseline (the original spec explicitly calls for "baseline models"
 * before "stronger models" in Phase 6) and a solid foundation to later swap
 * in a real trained forecaster without changing the API contract.
 */

// Returns a day-by-day units-sold series for a product (or all products in
// the business if productId is omitted), zero-filled for days with no sales.
async function dailySalesSeries(businessId, productId, lookbackDays = 60) {
  const to = new Date();
  to.setHours(23, 59, 59, 999);
  const from = new Date(to);
  from.setDate(from.getDate() - lookbackDays + 1);
  from.setHours(0, 0, 0, 0);

  const match = { business: new ObjectId(businessId), date: { $gte: from, $lte: to } };
  if (productId) match.product = new ObjectId(productId);

  const rows = await Sale.aggregate([
    { $match: match },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
        qty: { $sum: "$quantity" },
        revenue: { $sum: { $subtract: [{ $multiply: ["$quantity", "$price"] }, "$discount"] } },
      },
    },
  ]);

  const byDate = new Map(rows.map((r) => [r._id, r]));
  const series = [];
  for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
    const key = d.toISOString().slice(0, 10);
    const row = byDate.get(key);
    series.push({ date: key, qty: row ? row.qty : 0, revenue: row ? row.revenue : 0 });
  }
  return series;
}

function mean(arr) {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
}

function stdDev(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  const variance = arr.reduce((sum, v) => sum + (v - m) ** 2, 0) / (arr.length - 1);
  return Math.sqrt(variance);
}

// Simple, explainable baseline forecast: blend a short-term average (last 7
// days) with a longer-term average (last 30 days) to get a trend-aware daily
// rate, then project it forward. Confidence scales with how much sales
// history actually exists (a product sold on 2 of 60 days gets low confidence).
function forecastFromSeries(series) {
  const last7 = series.slice(-7).map((d) => d.qty);
  const last30 = series.slice(-30).map((d) => d.qty);
  const recentAvg = mean(last7);
  const baseAvg = mean(last30) || recentAvg;
  const daysWithSales = series.filter((d) => d.qty > 0).length;

  // Trend ratio: is the last week running hot or cold vs the last month?
  const trend = baseAvg > 0 ? recentAvg / baseAvg : 1;
  const boundedTrend = Math.min(Math.max(trend, 0.5), 1.8);

  const dailyRate = Math.max(recentAvg * 0.6 + baseAvg * 0.4, 0);
  const tomorrowRate = dailyRate * boundedTrend;

  const confidence = Math.min(0.92, Math.max(0.15, (daysWithSales / series.length) * 1.15));

  return {
    tomorrow: Math.round(tomorrowRate),
    next7Days: Math.round(dailyRate * boundedTrend * 7),
    next30Days: Math.round(dailyRate * ((boundedTrend + 1) / 2) * 30),
    dailyRate,
    confidence: Number(confidence.toFixed(2)),
    trend: Number(boundedTrend.toFixed(2)),
  };
}

async function forecastProduct(businessId, product) {
  const series = await dailySalesSeries(businessId, product._id, 60);
  const f = forecastFromSeries(series);
  return {
    productId: product._id,
    product: product.name,
    category: product.category,
    currentStock: product.stock,
    ...f,
  };
}

async function forecastAllProducts(businessId) {
  const products = await Product.find({ business: businessId });
  const forecasts = await Promise.all(products.map((p) => forecastProduct(businessId, p)));
  return forecasts;
}

// Phase 7 - stockout probability + reorder recommendation, slow-moving flag
function inventorySignal(forecast) {
  const { currentStock, next7Days, next30Days } = forecast;
  const stockoutProbability =
    next7Days === 0 ? 0 : Math.min(1, Math.max(0, (next7Days - currentStock) / next7Days));
  // Reorder up to 1.5x the 7-day forecast as a buffer, minus what's on hand.
  const targetBuffer = Math.ceil(next7Days * 1.5);
  const recommendedOrder = Math.max(targetBuffer - currentStock, 0);
  const isSlowMoving = next30Days < currentStock * 0.15 && currentStock > 5;

  return {
    ...forecast,
    stockoutProbability: Number(stockoutProbability.toFixed(2)),
    recommendedOrder,
    isSlowMoving,
  };
}

// Phase 8 - z-score based anomaly detection over real sale transactions
async function detectAnomalies(businessId, days = 30) {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - days);

  const sales = await Sale.find({ business: businessId, date: { $gte: from, $lte: to } })
    .populate("product", "name price")
    .sort({ date: -1 });

  const totals = sales.map((s) => s.quantity * s.price - (s.discount || 0));
  const m = mean(totals);
  const sd = stdDev(totals);

  const billingAnomalies = sales
    .map((s) => {
      const total = s.quantity * s.price - (s.discount || 0);
      const z = sd > 0 ? (total - m) / sd : 0;
      return { sale: s, total, z };
    })
    .filter((x) => x.z > 2)
    .sort((a, b) => b.z - a.z)
    .slice(0, 15)
    .map((x) => ({
      transactionId: x.sale._id,
      product: x.sale.product?.name || "Unknown",
      amount: Math.round(x.total),
      date: x.sale.date,
      normalRange: [Math.round(Math.max(m - sd, 0)), Math.round(m + sd)],
      risk: x.z > 3 ? "HIGH" : "MEDIUM",
    }));

  const unusualDiscounts = sales
    .filter((s) => s.discount > 0 && s.quantity * s.price > 0)
    .map((s) => ({ sale: s, pct: s.discount / (s.quantity * s.price) }))
    .filter((x) => x.pct > 0.25)
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 10)
    .map((x) => ({
      transactionId: x.sale._id,
      product: x.sale.product?.name || "Unknown",
      discountPct: Math.round(x.pct * 100),
      date: x.sale.date,
    }));

  // Daily revenue spikes/drops
  const daily = await dailySalesSeries(businessId, null, days);
  const revenues = daily.map((d) => d.revenue);
  const rM = mean(revenues);
  const rSd = stdDev(revenues);
  const salesSpikesAndDrops = daily
    .map((d) => ({ ...d, z: rSd > 0 ? (d.revenue - rM) / rSd : 0 }))
    .filter((d) => Math.abs(d.z) > 2)
    .map((d) => ({
      date: d.date,
      revenue: Math.round(d.revenue),
      type: d.z > 0 ? "spike" : "drop",
      deviation: Number(d.z.toFixed(1)),
    }));

  return { billingAnomalies, unusualDiscounts, salesSpikesAndDrops, transactionsAnalyzed: sales.length };
}

// Phase 9 - business diagnosis: current vs previous period, category/product
// level decomposition, and a plain-language primary issue.
async function diagnose(businessId, days = 30) {
  const now = new Date();
  const currFrom = new Date(now);
  currFrom.setDate(currFrom.getDate() - days);
  const prevTo = new Date(currFrom);
  const prevFrom = new Date(currFrom);
  prevFrom.setDate(prevFrom.getDate() - days);

  const [currCat, prevCat, currAgg, prevAgg, outOfStock] = await Promise.all([
    Sale.aggregate([
      { $match: { business: new ObjectId(businessId), date: { $gte: currFrom, $lte: now } } },
      { $lookup: { from: "products", localField: "product", foreignField: "_id", as: "p" } },
      { $unwind: "$p" },
      {
        $group: {
          _id: "$p.category",
          revenue: { $sum: { $subtract: [{ $multiply: ["$quantity", "$price"] }, "$discount"] } },
        },
      },
    ]),
    Sale.aggregate([
      { $match: { business: new ObjectId(businessId), date: { $gte: prevFrom, $lte: prevTo } } },
      { $lookup: { from: "products", localField: "product", foreignField: "_id", as: "p" } },
      { $unwind: "$p" },
      {
        $group: {
          _id: "$p.category",
          revenue: { $sum: { $subtract: [{ $multiply: ["$quantity", "$price"] }, "$discount"] } },
        },
      },
    ]),
    Sale.aggregate([
      { $match: { business: new ObjectId(businessId), date: { $gte: currFrom, $lte: now } } },
      {
        $group: {
          _id: null,
          revenue: { $sum: { $subtract: [{ $multiply: ["$quantity", "$price"] }, "$discount"] } },
          orders: { $sum: 1 },
        },
      },
    ]),
    Sale.aggregate([
      { $match: { business: new ObjectId(businessId), date: { $gte: prevFrom, $lte: prevTo } } },
      {
        $group: {
          _id: null,
          revenue: { $sum: { $subtract: [{ $multiply: ["$quantity", "$price"] }, "$discount"] } },
          orders: { $sum: 1 },
        },
      },
    ]),
    Product.find({ business: businessId, stock: 0 }),
  ]);

  const curr = currAgg[0] || { revenue: 0, orders: 0 };
  const prev = prevAgg[0] || { revenue: 0, orders: 0 };
  const revenueChangePct = prev.revenue ? ((curr.revenue - prev.revenue) / prev.revenue) * 100 : 0;
  const currAOV = curr.orders ? curr.revenue / curr.orders : 0;
  const prevAOV = prev.orders ? prev.revenue / prev.orders : 0;
  const aovChangePct = prevAOV ? ((currAOV - prevAOV) / prevAOV) * 100 : 0;

  const prevCatMap = new Map(prevCat.map((c) => [c._id, c.revenue]));
  const categoryDeltas = currCat
    .map((c) => {
      const prevRev = prevCatMap.get(c._id) || 0;
      const change = prevRev ? ((c.revenue - prevRev) / prevRev) * 100 : 0;
      return { category: c._id || "Uncategorized", currentRevenue: c.revenue, change: Number(change.toFixed(1)) };
    })
    .sort((a, b) => a.change - b.change);

  const worstCategory = categoryDeltas[0];
  const rootCauses = [];

  if (worstCategory && worstCategory.change < -10) {
    rootCauses.push({
      factor: `${worstCategory.category} category`,
      detail: `Revenue ${worstCategory.change}% vs the previous ${days} days`,
    });
  }
  if (outOfStock.length > 0) {
    rootCauses.push({
      factor: "Stockouts",
      detail: `${outOfStock.length} product(s) currently at zero stock: ${outOfStock
        .slice(0, 5)
        .map((p) => p.name)
        .join(", ")}${outOfStock.length > 5 ? ", ..." : ""}`,
    });
  }
  if (aovChangePct < -5) {
    rootCauses.push({
      factor: "Average order value",
      detail: `Down ${aovChangePct.toFixed(1)}% vs the previous period`,
    });
  }

  let primaryIssue;
  if (revenueChangePct >= -2) {
    primaryIssue =
      revenueChangePct > 2
        ? `Revenue is up ${revenueChangePct.toFixed(1)}% vs the previous ${days} days — no issue detected.`
        : `Revenue is roughly flat (${revenueChangePct.toFixed(1)}%) vs the previous ${days} days.`;
  } else if (outOfStock.length > 0 && worstCategory && outOfStock.some((p) => p.category === worstCategory.category)) {
    primaryIssue = `Stockouts in ${worstCategory.category} are the likely primary driver of the ${Math.abs(
      revenueChangePct
    ).toFixed(1)}% revenue decline.`;
  } else if (worstCategory && worstCategory.change < -10) {
    primaryIssue = `The ${worstCategory.category} category is the largest driver of the ${Math.abs(
      revenueChangePct
    ).toFixed(1)}% revenue decline.`;
  } else {
    primaryIssue = `Revenue is down ${Math.abs(
      revenueChangePct
    ).toFixed(1)}% vs the previous ${days} days, spread across categories with no single dominant cause.`;
  }

  return {
    days,
    revenueChangePct: Number(revenueChangePct.toFixed(1)),
    aovChangePct: Number(aovChangePct.toFixed(1)),
    categoryDeltas,
    outOfStockCount: outOfStock.length,
    rootCauses,
    primaryIssue,
  };
}

// Phase 10 - growth recommendations built from the signals above
async function growthRecommendations(businessId) {
  const forecasts = await forecastAllProducts(businessId);
  const signals = forecasts.map(inventorySignal);

  const recommendations = [];

  const stockoutRisks = signals
    .filter((s) => s.stockoutProbability > 0.5 && s.recommendedOrder > 0)
    .sort((a, b) => b.stockoutProbability - a.stockoutProbability)
    .slice(0, 3);

  stockoutRisks.forEach((s) => {
    recommendations.push({
      title: `Restock ${s.product}`,
      reason: `Stockout probability ${Math.round(s.stockoutProbability * 100)}% over the next 7 days at current stock (${s.currentStock}).`,
      supportingData: `7-day forecast: ${s.next7Days} units. Recommended order: ${s.recommendedOrder} units.`,
      confidence: s.confidence,
      priority: s.stockoutProbability > 0.75 ? "High" : "Medium",
      timeHorizon: "This week",
    });
  });

  const slowMovers = signals.filter((s) => s.isSlowMoving).slice(0, 3);
  slowMovers.forEach((s) => {
    recommendations.push({
      title: `Reduce purchasing of ${s.product}`,
      reason: "Excess inventory relative to recent demand.",
      supportingData: `30-day forecast: ${s.next30Days} units vs. current stock of ${s.currentStock}.`,
      confidence: s.confidence,
      priority: "Low",
      timeHorizon: "Next 30 days",
    });
  });

  const diag = await diagnose(businessId, 30);
  const bestCategory = [...diag.categoryDeltas].sort((a, b) => b.change - a.change)[0];
  if (bestCategory && bestCategory.change > 10) {
    recommendations.push({
      title: `Focus promotion on ${bestCategory.category}`,
      reason: "High demand growth vs. the previous period.",
      supportingData: `Revenue up ${bestCategory.change}% in this category.`,
      confidence: 0.6,
      priority: "Medium",
      timeHorizon: "This month",
    });
  }

  return recommendations.sort((a, b) => {
    const order = { High: 0, Medium: 1, Low: 2 };
    return order[a.priority] - order[b.priority];
  });
}

module.exports = {
  dailySalesSeries,
  forecastFromSeries,
  forecastProduct,
  forecastAllProducts,
  inventorySignal,
  detectAnomalies,
  diagnose,
  growthRecommendations,
  mean,
  stdDev,
};
