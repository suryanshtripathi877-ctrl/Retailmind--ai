const asyncHandler = require("express-async-handler");
const Product = require("../models/Product");
const { saveProductPhoto, removeStoredPhoto } = require("../utils/photoStore");

// Rating is optional (null = not rated). When given it must be a number from 0 to 5.
function parseRating(value) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 5) {
    const err = new Error("Rating must be a number from 0 to 5.");
    err.status = 400;
    throw err;
  }
  return n;
}

const listProducts = asyncHandler(async (req, res) => {
  const { search, category, store } = req.query;
  const filter = { business: req.businessId };
  if (search) filter.name = { $regex: search, $options: "i" };
  if (category) filter.category = category;
  if (store) filter.store = store;

  const products = await Product.find(filter).populate("store", "name").sort({ createdAt: -1 });
  res.json({ products });
});

const getProduct = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, business: req.businessId });
  if (!product) {
    res.status(404);
    throw new Error("Product not found.");
  }
  res.json({ product });
});

const createProduct = asyncHandler(async (req, res) => {
  const { name, category, price, cost, stock, supplier, sku, store } = req.body;
  if (!name || price === undefined) {
    res.status(400);
    throw new Error("Product name and price are required.");
  }
  let rating;
  try {
    rating = parseRating(req.body.rating);
  } catch (err) {
    res.status(400);
    throw err;
  }

  const product = await Product.create({
    business: req.businessId,
    name,
    category,
    price,
    cost,
    stock,
    supplier,
    sku,
    store: store || null,
    rating: rating === undefined ? null : rating,
  });

  res.status(201).json({ product });
});

const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, business: req.businessId });
  if (!product) {
    res.status(404);
    throw new Error("Product not found.");
  }

  const fields = ["name", "category", "price", "cost", "stock", "supplier", "sku", "store"];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) product[f] = req.body[f];
  });
  let rating;
  try {
    rating = parseRating(req.body.rating);
  } catch (err) {
    res.status(400);
    throw err;
  }
  if (rating !== undefined) product.rating = rating;

  await product.save();
  res.json({ product });
});

const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findOneAndDelete({ _id: req.params.id, business: req.businessId });
  if (!product) {
    res.status(404);
    throw new Error("Product not found.");
  }
  res.json({ message: "Product deleted." });
});

// @route POST /api/products/:id/photo   (multipart, field "photo")   owner/manager
const uploadProductPhoto = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error("Photo file bhejein (field name: photo).");
  }
  const product = await Product.findOne({ _id: req.params.id, business: req.businessId });
  if (!product) {
    res.status(404);
    throw new Error("Product not found.");
  }
  let url;
  try {
    url = await saveProductPhoto(req.businessId, product._id, req.file.buffer);
  } catch (err) {
    res.status(400);
    throw err;
  }
  const old = product.photoUrl;
  product.photoUrl = url;
  await product.save();
  removeStoredPhoto(old);
  res.json({ photoUrl: url });
});

// @route DELETE /api/products/:id/photo   owner/manager
const deleteProductPhoto = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, business: req.businessId });
  if (!product) {
    res.status(404);
    throw new Error("Product not found.");
  }
  removeStoredPhoto(product.photoUrl);
  product.photoUrl = null;
  await product.save();
  res.json({ photoUrl: null });
});

module.exports = {
  listProducts, getProduct, createProduct, updateProduct, deleteProduct, parseRating,
  uploadProductPhoto, deleteProductPhoto,
};
