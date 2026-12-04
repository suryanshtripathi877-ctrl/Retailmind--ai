require("dotenv").config();
const mongoose = require("mongoose");
const Product = require("./models/Product");
const Sale = require("./models/Sale");
const Order = require("./models/Order");
const Business = require("./models/Business");
mongoose.connect(process.env.MONGO_URI).then(async () => {
  const b = await Business.findOne({ name: "Demo Supermarket" });
  const bad = await Product.find({ business: b._id, name: { $in: ["Rahul Sharma", "Anita Verma"] } }).lean();
  for (const p of bad) {
    const sales = await Sale.countDocuments({ business: b._id, product: p._id });
    const orders = await Order.countDocuments({ business: b._id, "items.product": p._id });
    console.log(p.name, "| sales:", sales, "| orders:", orders);
  }
  process.exit(0);
}).catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
