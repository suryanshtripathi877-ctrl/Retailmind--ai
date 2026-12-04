const asyncHandler = require("express-async-handler");
const Business = require("../models/Business");
const Store = require("../models/Store");
const Product = require("../models/Product");
const Sale = require("../models/Sale");
const Order = require("../models/Order");
const Review = require("../models/Review");

// @route GET /api/backup   (owner only)
// Business data only. Customer accounts, password hashes, and API key hashes are never included.
const exportBackup = asyncHandler(async (req, res) => {
  const b = req.businessId;
  const [biz, stores, products, sales, orders, reviews] = await Promise.all([
    Business.findById(b).select("name location").lean(),
    Store.find({ business: b }).lean(),
    Product.find({ business: b }).lean(),
    Sale.find({ business: b }).populate("product", "name").sort({ date: 1 }).lean(),
    Order.find({ business: b }).sort({ createdAt: 1 }).lean(),
    Review.find({ business: b }).populate("product", "name").lean(),
  ]);

  const data = {
    exportedAt: new Date(),
    business: { name: biz?.name, location: biz?.location },
    stores: stores.map((s) => ({ name: s.name, location: s.location })),
    products: products.map((p) => ({
      name: p.name, category: p.category, price: p.price, cost: p.cost,
      stock: p.stock, sku: p.sku, supplier: p.supplier, rating: p.rating, photoUrl: p.photoUrl,
    })),
    sales: sales.map((s) => ({
      date: s.date, product: s.product?.name, quantity: s.quantity, price: s.price,
      discount: s.discount, customer: s.customer, employee: s.employee,
    })),
    orders: orders.map((o) => ({
      orderNumber: o.orderNumber, createdAt: o.createdAt, customerName: o.customerName, phone: o.phone,
      fulfillment: o.fulfillment, address: o.address, status: o.status, total: o.total,
      items: o.items.map((i) => ({ name: i.name, quantity: i.quantity, price: i.price })),
    })),
    reviews: reviews.map((r) => ({
      product: r.product?.name, customerName: r.customerName, rating: r.rating,
      comment: r.comment, status: r.status, createdAt: r.createdAt,
    })),
  };

  res.set({
    "Content-Type": "application/json; charset=utf-8",
    "Content-Disposition": `attachment; filename="retailmind-backup-${new Date().toISOString().slice(0, 10)}.json"`,
  });
  res.send(JSON.stringify(data, null, 2));
});

module.exports = { exportBackup };
