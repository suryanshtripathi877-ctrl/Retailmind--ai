const asyncHandler = require("express-async-handler");
const Store = require("../models/Store");
const Product = require("../models/Product");

const listStores = asyncHandler(async (req, res) => {
  const stores = await Store.find({ business: req.businessId }).sort({ createdAt: 1 });
  res.json({ stores });
});

const createStore = asyncHandler(async (req, res) => {
  const { name, location } = req.body;
  if (!name) {
    res.status(400);
    throw new Error("Store name is required.");
  }
  const store = await Store.create({ business: req.businessId, name, location });
  res.status(201).json({ store });
});

const updateStore = asyncHandler(async (req, res) => {
  const store = await Store.findOne({ _id: req.params.id, business: req.businessId });
  if (!store) {
    res.status(404);
    throw new Error("Store not found.");
  }
  ["name", "location", "isActive"].forEach((f) => {
    if (req.body[f] !== undefined) store[f] = req.body[f];
  });
  await store.save();
  res.json({ store });
});

const deleteStore = asyncHandler(async (req, res) => {
  const store = await Store.findOne({ _id: req.params.id, business: req.businessId });
  if (!store) {
    res.status(404);
    throw new Error("Store not found.");
  }
  const productsUsingStore = await Product.countDocuments({ store: store._id });
  if (productsUsingStore > 0) {
    res.status(409);
    throw new Error(
      `Can't delete this store — ${productsUsingStore} product(s) are still assigned to it. Reassign them first.`
    );
  }
  await store.deleteOne();
  res.json({ message: "Store deleted." });
});

module.exports = { listStores, createStore, updateStore, deleteStore };
