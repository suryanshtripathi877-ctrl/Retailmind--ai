const asyncHandler = require("express-async-handler");
const Product = require("../models/Product");
const Sale = require("../models/Sale");

const WINDOW_DAYS = 30; // how far back to measure sales speed
const COVER_DAYS = 30; // how many days of stock to order for
const ALERT_DAYS = 14; // show products that run out within this many days

// Pure logic, separated for testing. units: Map(productId -> units sold in WINDOW_DAYS)
function planReorder(products, units, windowDays = WINDOW_DAYS, coverDays = COVER_DAYS) {
  const out = [];
  for (const p of products) {
    const total = units.get(String(p._id)) || 0;
    if (total <= 0) continue; // no sales, so no basis for a suggestion

    const avgDaily = total / windowDays;
    const stock = p.stock || 0;
    const daysLeft = stock / avgDaily;
    if (daysLeft > ALERT_DAYS) continue;

    const suggestedQty = Math.max(0, Math.ceil(avgDaily * coverDays - stock));
    if (suggestedQty === 0) continue;

    out.push({
      id: String(p._id),
      name: p.name,
      stock,
      avgDaily: Math.round(avgDaily * 10) / 10,
      daysLeft: Math.floor(daysLeft),
      suggestedQty,
      urgency: daysLeft <= 7 ? "now" : "soon",
    });
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft);
}

// @route GET /api/reorder   (owner, manager)
const getReorder = asyncHandler(async (req, res) => {
  const since = new Date(Date.now() - WINDOW_DAYS * 86400000);
  const [products, unitRows] = await Promise.all([
    Product.find({ business: req.businessId }).select("name stock").lean(),
    Sale.aggregate([
      { $match: { business: req.businessId, date: { $gte: since } } },
      { $group: { _id: "$product", units: { $sum: "$quantity" } } },
    ]),
  ]);
  const units = new Map(unitRows.map((r) => [String(r._id), r.units]));
  res.json({
    windowDays: WINDOW_DAYS,
    coverDays: COVER_DAYS,
    items: planReorder(products, units),
  });
});

module.exports = { getReorder, planReorder };
