const asyncHandler = require("express-async-handler");
const crypto = require("crypto");
const mongoose = require("mongoose");
const Business = require("../models/Business");
const Product = require("../models/Product");
const Sale = require("../models/Sale");
const Order = require("../models/Order");

const isId = (v) => mongoose.Types.ObjectId.isValid(v);
const makeOrderNumber = () =>
  `ORD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
const MAX_ITEMS = 30;
const MAX_QTY = 50;

// @route POST /api/public/:businessId/orders   (customer login)
// body: { name, phone, fulfillment: "pickup"|"delivery", address?, items: [{ productId, quantity }] }
const placeOrder = asyncHandler(async (req, res) => {
  const { businessId } = req.params;
  if (!isId(businessId) || !(await Business.findById(businessId).select("_id"))) {
    res.status(404);
    throw new Error("Shop not found.");
  }

  const name = String(req.body.name || "").trim();
  const phone = String(req.body.phone || "").replace(/[\s-]/g, "");
  const fulfillment = req.body.fulfillment === "delivery" ? "delivery" : "pickup";
  const address = String(req.body.address || "").trim().slice(0, 300);

  if (!name || name.length > 80) {
    res.status(400);
    throw new Error("Apna naam daalein.");
  }
  if (!/^\+?\d{10,15}$/.test(phone)) {
    res.status(400);
    throw new Error("Sahi phone number daalein (10 se 15 digits).");
  }
  if (fulfillment === "delivery" && !address) {
    res.status(400);
    throw new Error("Delivery ke liye address daalein.");
  }

  const items = Array.isArray(req.body.items) ? req.body.items : [];
  if (items.length === 0 || items.length > MAX_ITEMS) {
    res.status(400);
    throw new Error(`Order mein 1 se ${MAX_ITEMS} products hone chahiye.`);
  }
  const wanted = new Map();
  for (const it of items) {
    const qty = Number(it.quantity);
    if (!isId(it.productId) || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
      res.status(400);
      throw new Error(`Quantity 1 se ${MAX_QTY} ke beech honi chahiye.`);
    }
    wanted.set(String(it.productId), (wanted.get(String(it.productId)) || 0) + qty);
  }

  // Prices always come from the server, never from the client.
  const products = await Product.find({ business: businessId, _id: { $in: [...wanted.keys()] } }).lean();
  if (products.length !== wanted.size) {
    res.status(400);
    throw new Error("Kuch product is shop mein nahi hain. Cart refresh karke dobara try karein.");
  }

  const lines = [];
  for (const p of products) {
    if (!(p.price > 0)) {
      res.status(400);
      throw new Error(`${p.name} ka price set nahi hai. Shop se sampark karein.`);
    }
    const qty = wanted.get(String(p._id));
    if ((p.stock || 0) < qty) {
      res.status(400);
      throw new Error(`${p.name} ka stock sirf ${p.stock || 0} bacha hai.`);
    }
    lines.push({ product: p._id, name: p.name, price: p.price, quantity: qty, lineTotal: p.price * qty });
  }

  // Take stock one product at a time. If one fails, give back what was already taken.
  const reserved = [];
  try {
    for (const l of lines) {
      const r = await Product.updateOne(
        { _id: l.product, business: businessId, stock: { $gte: l.quantity } },
        { $inc: { stock: -l.quantity } }
      );
      if (r.modifiedCount !== 1) throw new Error(`${l.name} abhi stock mein nahi hai. Dobara try karein.`);
      reserved.push(l);
    }
  } catch (err) {
    for (const l of reserved) await Product.updateOne({ _id: l.product }, { $inc: { stock: l.quantity } });
    res.status(409);
    throw err;
  }

  const total = lines.reduce((s, l) => s + l.lineTotal, 0);
  const order = await Order.create({
    business: businessId,
    customer: req.customer._id,
    orderNumber: makeOrderNumber(),
    customerName: name,
    phone,
    fulfillment,
    address: fulfillment === "delivery" ? address : "",
    items: lines,
    total,
    paymentMethod: "cod",
    status: "new",
    stockReserved: true,
  });

  req.businessId = String(businessId); // lets the live dashboard refresh
  res.status(201).json({
    orderNumber: order.orderNumber,
    total,
    status: order.status,
    message: "Order place ho gaya. Payment delivery par karein (cash on delivery).",
  });
});

const publicOrder = (o) => ({
  orderNumber: o.orderNumber,
  status: o.status,
  fulfillment: o.fulfillment,
  total: o.total,
  items: o.items.map((i) => ({ name: i.name, quantity: i.quantity, lineTotal: i.lineTotal })),
  createdAt: o.createdAt,
});

// @route GET /api/public/:businessId/orders/mine   (customer login)
const listMyOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ business: req.params.businessId, customer: req.customer._id })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  res.json({ orders: orders.map(publicOrder) });
});

// @route GET /api/orders?status=new   (owner, manager, staff)
const listOrders = asyncHandler(async (req, res) => {
  const filter = { business: req.businessId };
  if (["new", "packed", "delivered", "cancelled"].includes(req.query.status)) filter.status = req.query.status;
  const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  res.json({
    orders: orders.map((o) => ({
      id: o._id,
      orderNumber: o.orderNumber,
      customerName: o.customerName,
      phone: o.phone,
      fulfillment: o.fulfillment,
      address: o.address,
      total: o.total,
      status: o.status,
      items: o.items.map((i) => ({ name: i.name, quantity: i.quantity, price: i.price, lineTotal: i.lineTotal })),
      createdAt: o.createdAt,
    })),
  });
});

const NEXT = {
  new: ["packed", "cancelled"],
  packed: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

// @route PATCH /api/orders/:id/status   body: { status }
const updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, business: req.businessId });
  if (!order) {
    res.status(404);
    throw new Error("Order not found.");
  }
  const to = req.body.status;
  if (!NEXT[order.status].includes(to)) {
    res.status(400);
    throw new Error(`Order ${order.status} se ${to} nahi ho sakta.`);
  }

  if (to === "cancelled" && order.stockReserved) {
    for (const i of order.items) {
      await Product.updateOne({ _id: i.product, business: req.businessId }, { $inc: { stock: i.quantity } });
    }
    order.stockReserved = false;
  }

  if (to === "delivered" && !order.saleRecorded) {
    for (const i of order.items) {
      await Sale.create({
        business: req.businessId,
        product: i.product,
        quantity: i.quantity,
        price: i.price,
        discount: 0,
        customer: order.customerName,
        employee: "Online order",
        date: new Date(),
      });
    }
    order.saleRecorded = true;
  }

  order.status = to;
  await order.save();
  res.json({ id: order._id, orderNumber: order.orderNumber, status: order.status });
});

// @route POST /api/public/:businessId/orders/:orderNumber/cancel   (customer login)
// Allowed only while the shop has not packed the order yet.
const cancelMyOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({
    business: req.params.businessId,
    customer: req.customer._id,
    orderNumber: req.params.orderNumber,
  });
  if (!order) {
    res.status(404);
    throw new Error("Order nahi mila.");
  }
  if (order.status !== "new") {
    res.status(400);
    throw new Error("Ye order ab cancel nahi ho sakta. Shop se sampark karein.");
  }
  if (order.stockReserved) {
    for (const i of order.items) {
      await Product.updateOne({ _id: i.product, business: order.business }, { $inc: { stock: i.quantity } });
    }
    order.stockReserved = false;
  }
  order.status = "cancelled";
  await order.save();
  req.businessId = String(order.business); // live dashboard refresh
  res.json({ orderNumber: order.orderNumber, status: order.status });
});

module.exports = { placeOrder, listMyOrders, listOrders, updateOrderStatus, cancelMyOrder };
