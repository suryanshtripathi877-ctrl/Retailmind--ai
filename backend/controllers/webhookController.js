const asyncHandler = require("express-async-handler");
const Product = require("../models/Product");
const Sale = require("../models/Sale");

const MAX_BATCH = 500;

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Looks up a product by SKU first, then by name (case-insensitive), within the business.
async function findProduct(businessId, { sku, product }) {
  if (sku) {
    const bySku = await Product.findOne({ business: businessId, sku: String(sku).trim() });
    if (bySku) return bySku;
  }
  if (product) {
    return Product.findOne({
      business: businessId,
      name: new RegExp(`^${escapeRegex(String(product).trim())}$`, "i"),
    });
  }
  return null;
}

// @route POST /api/webhooks/sales   (auth: X-API-Key)
// Body: one sale, or { "sales": [ ... ] } for a batch of up to 500.
// Each sale: { product | sku, quantity, price?, discount?, customer?, employee?, date? }
const createSales = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const items = Array.isArray(body.sales) ? body.sales : [body];

  if (items.length === 0 || items.length > MAX_BATCH) {
    res.status(400);
    throw new Error(`Send between 1 and ${MAX_BATCH} sales per request.`);
  }

  const results = { created: 0, failed: [] };

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    try {
      const quantity = Number(item.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0) throw new Error("quantity must be a number greater than 0");

      const product = await findProduct(req.businessId, item);
      if (!product) throw new Error(`product not found (sku: ${item.sku || "-"}, name: ${item.product || "-"})`);

      const date = item.date ? new Date(item.date) : new Date();
      if (Number.isNaN(date.getTime())) throw new Error("date is invalid");

      await Sale.create({
        business: req.businessId,
        product: product._id,
        quantity,
        price: item.price !== undefined ? Number(item.price) : product.price,
        discount: Number(item.discount) || 0,
        customer: item.customer || "",
        employee: item.employee || "",
        date,
      });
      results.created++;
    } catch (err) {
      results.failed.push({ index: i, error: err.message });
    }
  }

  // The app-level middleware publishes a live update for this business on success.
  res.status(results.created ? 201 : 400).json({
    created: results.created,
    failed: results.failed.length,
    errors: results.failed,
    total: items.length,
  });
});

module.exports = { createSales };
