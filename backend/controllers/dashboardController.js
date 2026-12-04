const asyncHandler = require("express-async-handler");
const mongoose = require("mongoose");
const Sale = require("../models/Sale");
const Product = require("../models/Product");
const liveBus = require("../utils/liveBus");

const ObjectId = mongoose.Types.ObjectId;
const HEARTBEAT_MS = 25000;
const DEBOUNCE_MS = 400;

function clampDays(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 30;
  return Math.min(Math.floor(n), 365);
}

function rangeDays(days) {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - days);
  return { from, to };
}

function pctChange(current, previous) {
  if (!previous) return current > 0 ? 100 : 0;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

// Builds the full dashboard payload for one business. Shared by the one-off
// JSON endpoint and the live stream so both always return the same shape.
async function buildSummary(businessIdRaw, days) {
  const businessId = new ObjectId(String(businessIdRaw));

  const { from: currFrom, to: currTo } = rangeDays(days);
  const { from: prevFrom, to: prevTo } = rangeDays(days * 2);
  prevTo.setDate(prevTo.getDate() - days);

  const revenueExpr = { $subtract: [{ $multiply: ["$quantity", "$price"] }, "$discount"] };

  const [currentAgg, previousAgg, products, topProducts, categoryAgg, trend, profitAgg] = await Promise.all([
    Sale.aggregate([
      { $match: { business: businessId, date: { $gte: currFrom, $lte: currTo } } },
      { $group: { _id: null, revenue: { $sum: revenueExpr }, orders: { $sum: 1 }, units: { $sum: "$quantity" } } },
    ]),
    Sale.aggregate([
      { $match: { business: businessId, date: { $gte: prevFrom, $lte: prevTo } } },
      { $group: { _id: null, revenue: { $sum: revenueExpr }, orders: { $sum: 1 } } },
    ]),
    Product.find({ business: businessId }).lean(),
    Sale.aggregate([
      { $match: { business: businessId, date: { $gte: currFrom, $lte: currTo } } },
      {
        $group: {
          _id: "$product",
          unitsSold: { $sum: "$quantity" },
          revenue: { $sum: revenueExpr },
        },
      },
      { $sort: { revenue: -1 } },
      { $lookup: { from: "products", localField: "_id", foreignField: "_id", as: "product" } },
      { $unwind: "$product" },
      { $project: { name: "$product.name", category: "$product.category", unitsSold: 1, revenue: 1 } },
    ]),
    Sale.aggregate([
      { $match: { business: businessId, date: { $gte: currFrom, $lte: currTo } } },
      { $lookup: { from: "products", localField: "product", foreignField: "_id", as: "product" } },
      { $unwind: "$product" },
      {
        $group: {
          _id: "$product.category",
          revenue: { $sum: revenueExpr },
          unitsSold: { $sum: "$quantity" },
        },
      },
      { $sort: { revenue: -1 } },
    ]),
    Sale.aggregate([
      { $match: { business: businessId, date: { $gte: currFrom, $lte: currTo } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
          revenue: { $sum: revenueExpr },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Sale.aggregate([
      { $match: { business: businessId, date: { $gte: currFrom, $lte: currTo } } },
      { $lookup: { from: "products", localField: "product", foreignField: "_id", as: "p" } },
      { $unwind: "$p" },
      {
        $group: {
          _id: null,
          profit: {
            $sum: {
              $subtract: [revenueExpr, { $multiply: ["$quantity", "$p.cost"] }],
            },
          },
        },
      },
    ]),
  ]);

  const current = currentAgg[0] || { revenue: 0, orders: 0, units: 0 };
  const previous = previousAgg[0] || { revenue: 0, orders: 0 };

  const inventoryValue = products.reduce((sum, p) => sum + (p.stock || 0) * (p.cost || 0), 0);
  // Profit uses today's catalog cost, because cost-at-time-of-sale isn't stored.
  const profit = profitAgg[0]?.profit || 0;

  const worstProducts = [...topProducts].sort((a, b) => a.unitsSold - b.unitsSold).slice(0, 5);

  const LOW_STOCK = 5;
  const lowStockAll = products
    .filter((p) => (p.stock || 0) <= LOW_STOCK)
    .sort((a, b) => (a.stock || 0) - (b.stock || 0));

  return {
    range: { days, from: currFrom, to: currTo },
    kpis: {
      revenue: current.revenue,
      revenueGrowth: pctChange(current.revenue, previous.revenue),
      orders: current.orders,
      ordersGrowth: pctChange(current.orders, previous.orders),
      profit,
      averageOrderValue: current.orders ? Number((current.revenue / current.orders).toFixed(2)) : 0,
      inventoryValue,
    },
    topProducts: topProducts.slice(0, 5),
    worstProducts,
    categoryPerformance: categoryAgg,
    salesTrend: trend.map((t) => ({ date: t._id, revenue: t.revenue, orders: t.orders })),
    productCount: products.length,
    lowStock: {
      threshold: LOW_STOCK,
      count: lowStockAll.length,
      items: lowStockAll.slice(0, 10).map((p) => ({ id: p._id, name: p.name, stock: p.stock || 0 })),
    },
    generatedAt: new Date(),
  };
}

// @route GET /api/dashboard/summary?days=30
const getSummary = asyncHandler(async (req, res) => {
  const days = clampDays(req.query.days);
  const summary = await buildSummary(req.businessId, days);
  res.json(summary);
});

// @route GET /api/dashboard/stream?days=30   (Server-Sent Events)
// Sends the current summary immediately, then pushes a fresh one every time
// this business's data changes (sales, products, imports, inventory). A
// heartbeat keeps proxies from closing idle connections.
const streamSummary = (req, res) => {
  const days = clampDays(req.query.days);
  const businessId = String(req.businessId);

  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();

  let closed = false;
  let inFlight = false;
  let queued = false;
  let debounceTimer = null;

  const send = (event, payload) => {
    if (!closed) res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  const push = async () => {
    if (closed) return;
    if (inFlight) {
      queued = true;
      return;
    }
    inFlight = true;
    try {
      const summary = await buildSummary(businessId, days);
      send("summary", summary);
    } catch (err) {
      send("error", { message: err.message || "Could not load dashboard." });
    } finally {
      inFlight = false;
      if (queued && !closed) {
        queued = false;
        push();
      }
    }
  };

  const schedulePush = () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(push, DEBOUNCE_MS);
  };

  const unsubscribe = liveBus.subscribe(businessId, schedulePush);
  const heartbeat = setInterval(() => {
    if (!closed) res.write(": ping\n\n");
  }, HEARTBEAT_MS);

  req.on("close", () => {
    closed = true;
    clearTimeout(debounceTimer);
    clearInterval(heartbeat);
    unsubscribe();
  });

  send("connected", { businessId, days });
  push();
};

module.exports = { getSummary, streamSummary, buildSummary, clampDays };
