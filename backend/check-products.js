require("dotenv").config();
const mongoose = require("mongoose");
const Product = require("./models/Product");
const Business = require("./models/Business");
mongoose.connect(process.env.MONGO_URI).then(async () => {
  const b = await Business.findOne({ name: "Demo Supermarket" });
  const bad = await Product.find({ business: b._id, category: { $in: ["1", "2", "3", "4", "5"] } })
    .select("name category price stock").lean();
  console.log("Suspicious products:", bad.length);
  bad.forEach((p) => console.log(" -", p.name, "| category:", p.category, "| price:", p.price, "| stock:", p.stock));
  process.exit(0);
}).catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
