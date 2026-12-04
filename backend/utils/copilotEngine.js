const mongoose = require("mongoose");
const Product = require("../models/Product");
const Sale = require("../models/Sale");
const engine = require("./aiEngine");

const ObjectId = mongoose.Types.ObjectId;

// A rule-based (not LLM) natural-language router. It matches the question
// against a broad set of known intents and answers using the real
// statistical engine above. When nothing matches, it falls back to a real
// business snapshot rather than a dead-end "I don't understand" message -
// honest about what it is (no fabricated reasoning), but always tries to
// be useful with whatever real data it has.

async function businessSnapshot(businessId, days = 30) {
  const from = new Date();
  from.setDate(from.getDate() - days);

  const [agg, topProductAgg, products] = await Promise.all([
    Sale.aggregate([
      { $match: { business: new ObjectId(businessId), date: { $gte: from } } },
      {
        $group: {
          _id: null,
          revenue: { $sum: { $subtract: [{ $multiply: ["$quantity", "$price"] }, "$discount"] } },
          orders: { $sum: 1 },
        },
      },
    ]),
    Sale.aggregate([
      { $match: { business: new ObjectId(businessId), date: { $gte: from } } },
      {
        $group: {
          _id: "$product",
          revenue: { $sum: { $subtract: [{ $multiply: ["$quantity", "$price"] }, "$discount"] } },
          units: { $sum: "$quantity" },
        },
      },
      { $sort: { revenue: -1 } },
      { $lookup: { from: "products", localField: "_id", foreignField: "_id", as: "p" } },
      { $unwind: "$p" },
      { $project: { name: "$p.name", revenue: 1, units: 1 } },
    ]),
    Product.find({ business: businessId }),
  ]);

  const totals = agg[0] || { revenue: 0, orders: 0 };
  const topProduct = topProductAgg[0] || null;
  const worstProduct = topProductAgg.length ? topProductAgg[topProductAgg.length - 1] : null;
  const outOfStock = products.filter((p) => p.stock === 0);

  return { days, revenue: totals.revenue, orders: totals.orders, topProduct, worstProduct, outOfStock, productCount: products.length };
}

function findMentionedProduct(question, products) {
  const q = question.toLowerCase();
  return products.find((p) => q.includes(p.name.toLowerCase()));
}

async function answerQuestion(businessId, question) {
  const q = (question || "").toLowerCase().trim();

  // Greetings / small talk
  if (/^(hi|hello|hey|yo|sup|good (morning|afternoon|evening))\b/.test(q)) {
    return "Hey! I can tell you about revenue, orders, top/worst products, stockout risk, reorder recommendations, slow-moving stock, category growth, or why sales moved. What do you want to know?";
  }
  if (/thank/.test(q)) return "Anytime — ask me anything else about the business.";

  // Why did sales/revenue move
  if (/(why|reason).*(sales|revenue).*(decrease|declin|drop|down|fell|change)|sales.*(down|dropp|up|increas)|revenue.*(down|dropp|up|increas)/.test(q)) {
    const diag = await engine.diagnose(businessId, 30);
    let reply = diag.primaryIssue;
    if (diag.rootCauses.length) {
      reply += " Contributing factors: " + diag.rootCauses.map((r) => `${r.factor} (${r.detail})`).join("; ") + ".";
    }
    return reply;
  }

  // Reorder / restock
  if (/reorder|restock|what.*(should i|to).*(order|buy)|need.*more stock/.test(q)) {
    const forecasts = await engine.forecastAllProducts(businessId);
    const signals = forecasts.map(engine.inventorySignal).filter((s) => s.recommendedOrder > 0);
    if (!signals.length) return "Nothing needs reordering right now based on the last 60 days of sales.";
    const top = signals.sort((a, b) => b.stockoutProbability - a.stockoutProbability).slice(0, 5);
    return (
      "Based on recent demand, I'd reorder: " +
      top.map((s) => `${s.product} (+${s.recommendedOrder} units, ${Math.round(s.stockoutProbability * 100)}% stockout risk)`).join("; ") +
      "."
    );
  }

  // Slow-moving / overstock
  if (/slow|slowest|not selling|dead stock|overstock|excess (inventory|stock)/.test(q)) {
    const forecasts = await engine.forecastAllProducts(businessId);
    const signals = forecasts.map(engine.inventorySignal).filter((s) => s.isSlowMoving);
    if (!signals.length) return "No clearly slow-moving products in the last 30 days of data.";
    return (
      "Slow-moving products: " +
      signals.slice(0, 5).map((s) => `${s.product} (${s.next30Days} predicted units vs ${s.currentStock} in stock)`).join("; ") +
      "."
    );
  }

  // Category growth
  if (/(fastest|growing|growth|best).*(category|categories)|which categor/.test(q)) {
    const diag = await engine.diagnose(businessId, 30);
    const best = [...diag.categoryDeltas].sort((a, b) => b.change - a.change)[0];
    if (!best) return "Not enough sales data yet to compare category growth.";
    return `${best.category} is growing fastest, up ${best.change}% vs the previous 30 days.`;
  }

  // Profit
  if (/improve.*profit|increase.*profit|profit.*(better|improve|grow)|more (money|profit)/.test(q)) {
    const recs = await engine.growthRecommendations(businessId);
    if (!recs.length) return "No specific profit recommendations yet — need more sales history. In general: check the Growth Advisor page as more sales data comes in.";
    return "Top ways to improve profit right now: " + recs.slice(0, 3).map((r) => `${r.title} — ${r.reason}`).join("; ") + ".";
  }

  // Stockout risk
  if (/stockout|out of stock|running low|low stock|will i run out/.test(q)) {
    const forecasts = await engine.forecastAllProducts(businessId);
    const signals = forecasts.map(engine.inventorySignal).filter((s) => s.stockoutProbability > 0.4);
    if (!signals.length) return "No products at meaningful stockout risk right now.";
    return "Stockout risk: " + signals.slice(0, 5).map((s) => `${s.product} (${Math.round(s.stockoutProbability * 100)}% risk)`).join("; ") + ".";
  }

  // Top / best sellers
  if (/(top|best|highest).*(product|seller|item)|what.*sells (best|most)/.test(q)) {
    const snap = await businessSnapshot(businessId, 30);
    if (!snap.topProduct) return "No sales in the last 30 days yet to rank products.";
    return `Your top seller over the last 30 days is ${snap.topProduct.name}, with ${snap.topProduct.units} units and ${Math.round(snap.topProduct.revenue).toLocaleString()} in revenue.`;
  }

  // Worst products
  if (/(worst|lowest|least).*(product|seller|item)/.test(q)) {
    const snap = await businessSnapshot(businessId, 30);
    if (!snap.worstProduct) return "No sales in the last 30 days yet to rank products.";
    return `Your lowest-performing product over the last 30 days is ${snap.worstProduct.name}, with just ${snap.worstProduct.units} units sold.`;
  }

  // Revenue / how much did I make
  if (/revenue|how much.*(made|earn|sold)|total sales\b/.test(q)) {
    const snap = await businessSnapshot(businessId, 30);
    return `Revenue over the last 30 days is ${Math.round(snap.revenue).toLocaleString()} across ${snap.orders} orders.`;
  }

  // Orders count
  if (/how many orders|order count|number of (orders|sales)/.test(q)) {
    const snap = await businessSnapshot(businessId, 30);
    return `You've had ${snap.orders} orders in the last 30 days.`;
  }

  // Anomalies
  if (/anomal|suspicious|fraud|unusual (transaction|sale)/.test(q)) {
    const result = await engine.detectAnomalies(businessId, 30);
    if (!result.billingAnomalies.length) return "No statistically unusual transactions found in the last 30 days.";
    return `Found ${result.billingAnomalies.length} unusual transaction(s) in the last 30 days, the largest being ${result.billingAnomalies[0].product} at ${result.billingAnomalies[0].amount}.`;
  }

  // Mentioned a specific product by name -> give its stats
  const products = await Product.find({ business: businessId });
  const mentioned = findMentionedProduct(q, products);
  if (mentioned) {
    const forecast = await engine.forecastProduct(businessId, mentioned);
    const signal = engine.inventorySignal(forecast);
    return `${mentioned.name}: ${mentioned.stock} in stock, priced at ${mentioned.price}. Forecast: ${forecast.next7Days} units over the next 7 days (${Math.round(signal.stockoutProbability * 100)}% stockout risk).`;
  }

  // General "how's business" / overview
  if (/how.*(business|doing|going)|overview|summary|snapshot|status/.test(q)) {
    const snap = await businessSnapshot(businessId, 30);
    let reply = `Last 30 days: ${Math.round(snap.revenue).toLocaleString()} in revenue across ${snap.orders} orders, ${snap.productCount} products tracked.`;
    if (snap.topProduct) reply += ` Top seller: ${snap.topProduct.name}.`;
    if (snap.outOfStock.length) reply += ` ${snap.outOfStock.length} product(s) are currently out of stock.`;
    return reply;
  }

  // Fallback: instead of a dead end, give a real snapshot plus guidance
  const snap = await businessSnapshot(businessId, 30);
  return (
    `I didn't quite catch a specific question there, so here's a quick snapshot: ${Math.round(
      snap.revenue
    ).toLocaleString()} in revenue and ${snap.orders} orders over the last 30 days. ` +
    "Try asking things like: \"why did sales drop\", \"what should I reorder\", \"what's my top product\", \"which category is growing\", \"how much revenue did I make\", or ask about a specific product by name."
  );
}

// Heuristic what-if price simulator. Uses a recent-demand baseline for the
// product plus an assumed price elasticity (-1.2, a typical retail default)
// rather than a trained elasticity model - explicitly labeled as an estimate.
async function simulatePriceChange(businessId, productNameOrId, newPrice) {
  const isObjectId = /^[a-f0-9]{24}$/i.test(productNameOrId || "");
  const product = await Product.findOne({
    business: businessId,
    ...(isObjectId ? { _id: productNameOrId } : { name: new RegExp(`^${productNameOrId}$`, "i") }),
  });

  if (!product) {
    return { found: false, message: `No product named "${productNameOrId}" found in this business.` };
  }

  const series = await engine.dailySalesSeries(businessId, product._id, 30);
  const forecast = engine.forecastFromSeries(series);
  const baselineDailyDemand = forecast.dailyRate;

  const ASSUMED_ELASTICITY = -1.2;
  const priceChangePct = product.price ? (newPrice - product.price) / product.price : 0;
  const demandChangePct = ASSUMED_ELASTICITY * priceChangePct;
  const expectedDailyDemand = Math.max(baselineDailyDemand * (1 + demandChangePct), 0);
  const expectedDemand30 = Math.round(expectedDailyDemand * 30);
  const expectedRevenue = Math.round(expectedDemand30 * newPrice);
  const expectedProfit = Math.round(expectedDemand30 * (newPrice - (product.cost || 0)));

  let risk = "LOW";
  if (Math.abs(priceChangePct) > 0.2) risk = "HIGH";
  else if (Math.abs(priceChangePct) > 0.1) risk = "MEDIUM";

  return {
    found: true,
    product: product.name,
    currentPrice: product.price,
    newPrice,
    priceChangePct: Number((priceChangePct * 100).toFixed(1)),
    assumedElasticity: ASSUMED_ELASTICITY,
    expectedDemand: expectedDemand30,
    expectedRevenue,
    expectedProfit,
    risk,
    note: "Estimate based on a 30-day demand baseline and an assumed price elasticity of -1.2 — not a trained elasticity model.",
  };
}

module.exports = { answerQuestion, simulatePriceChange };
