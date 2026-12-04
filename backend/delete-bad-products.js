require("dotenv").config();
const mongoose = require("mongoose");
const Product = require("./models/Product");
const Sale = require("./models/Sale");
const Order = require("./models/Order");
const Business = require("./models/Business");
const APPLY = process.argv.includes("--apply");
const NAMES = ["Rahul Sharma", "Anita Verma"];
mongoose.connect(process.env.MONGO_URI).then(async () => {
  const b = await Business.findOne({ name: "Demo Supermarket" });
  const list = await Product.find({ business: b._id, name: { $in: NAMES } }).lean();
  const safe = [];
  for (const p of list) {
    const sales = await Sale.countDocuments({ business: b._id, product: p._id });
    const orders = await Order.countDocuments({ business: b._id, "items.product": p._id });
    console.log((sales + orders === 0 ? "SAFE  " : "SKIP  ") + p.name + " | sales: " + sales + " | orders: " + orders);
    if (sales + orders === 0) safe.push(p._id);
  }
  if (!APPLY) {
    console.log("\nDry run only. Run: node delete-bad-products.js --apply");
  } else if (safe.length) {
    const res = await Product.deleteMany({ business: b._id, _id: { $in: safe } });
    console.log("\nDeleted " + res.deletedCount + " products.");
  } else {
    console.log("\nNothing to delete.");
  }
  process.exit(0);
}).catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
