const asyncHandler = require("express-async-handler");
const InventoryLog = require("../models/InventoryLog");
const Product = require("../models/Product");

const listInventoryLogs = asyncHandler(async (req, res) => {
  const { product } = req.query;
  const filter = { business: req.businessId };
  if (product) filter.product = product;

  const logs = await InventoryLog.find(filter).populate("product", "name").sort({ date: -1 }).limit(200);
  res.json({ logs });
});

const createInventoryLog = asyncHandler(async (req, res) => {
  const { product, date, openingStock, purchases, sales } = req.body;

  if (!product) {
    res.status(400);
    throw new Error("A product is required.");
  }

  const productDoc = await Product.findOne({ _id: product, business: req.businessId });
  if (!productDoc) {
    res.status(404);
    throw new Error("Product not found in this business.");
  }

  const opening = openingStock !== undefined ? openingStock : productDoc.stock;
  const purch = purchases || 0;
  const sold = sales || 0;
  const closing = Math.max(opening + purch - sold, 0);

  const log = await InventoryLog.create({
    business: req.businessId,
    product,
    date: date || Date.now(),
    openingStock: opening,
    purchases: purch,
    sales: sold,
    closingStock: closing,
  });

  productDoc.stock = closing;
  await productDoc.save();

  res.status(201).json({ log });
});

module.exports = { listInventoryLogs, createInventoryLog };
