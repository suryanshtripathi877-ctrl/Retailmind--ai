const asyncHandler = require("express-async-handler");
const Sale = require("../models/Sale");
const Product = require("../models/Product");

const listSales = asyncHandler(async (req, res) => {
  const { from, to, product } = req.query;
  const filter = { business: req.businessId };
  if (product) filter.product = product;
  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = new Date(from);
    if (to) filter.date.$lte = new Date(to);
  }

  const sales = await Sale.find(filter).populate("product", "name category").sort({ date: -1 }).limit(500);
  res.json({ sales });
});

const createSale = asyncHandler(async (req, res) => {
  const { product, quantity, price, discount, customer, employee, date } = req.body;

  if (!product || !quantity) {
    res.status(400);
    throw new Error("A product and quantity are required.");
  }

  const productDoc = await Product.findOne({ _id: product, business: req.businessId });
  if (!productDoc) {
    res.status(404);
    throw new Error("Product not found in this business.");
  }

  const sale = await Sale.create({
    business: req.businessId,
    product,
    quantity,
    price: price !== undefined ? price : productDoc.price,
    discount: discount || 0,
    customer,
    employee,
    date: date || Date.now(),
  });

  productDoc.stock = Math.max(productDoc.stock - quantity, 0);
  await productDoc.save();

  res.status(201).json({ sale });
});

const deleteSale = asyncHandler(async (req, res) => {
  const sale = await Sale.findOneAndDelete({ _id: req.params.id, business: req.businessId });
  if (!sale) {
    res.status(404);
    throw new Error("Sale not found.");
  }
  res.json({ message: "Sale deleted." });
});

module.exports = { listSales, createSale, deleteSale };
