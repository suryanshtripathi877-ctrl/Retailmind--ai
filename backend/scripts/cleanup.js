require("dotenv").config();
const mongoose = require("mongoose");
const Business = require("../models/Business");
const Product = require("../models/Product");
const Sale = require("../models/Sale");
const InventoryLog = require("../models/InventoryLog");
const APPLY = process.argv.includes("--apply");
const isDigits = (n) => /^\d+$/.test(String(n).trim());

async function main() {
  await mongoose.connect(process.env.MONGO_URI);
  for (const biz of await Business.find().select("name")) {
    const products = await Product.find({ business: biz._id }).select("name createdAt").lean();
    const salesRows = await Sale.aggregate([{ $match: { business: biz._id } }, { $group: { _id: "$product", n: { $sum: 1 } } }]);
    const sold = new Map(salesRows.map((r) => [String(r._id), r.n]));
    const salesOf = (p) => sold.get(String(p._id)) || 0;

    // 1. Junk: digit-only names with no sales (leftovers from a mis-mapped import)
    const junk = products.filter((p) => isDigits(p.name) && salesOf(p) === 0);
    const junkIds = new Set(junk.map((j) => String(j._id)));

    // 2. Real duplicates: same name, keep the one with most sales (ties: oldest)
    const groups = {};
    for (const p of products.filter((p) => !junkIds.has(String(p._id)))) {
      const key = p.name.trim().toLowerCase();
      (groups[key] = groups[key] || []).push(p);
    }
    const merges = [];
    for (const list of Object.values(groups)) {
      if (list.length < 2) continue;
      list.sort((a, b) => salesOf(b) - salesOf(a) || new Date(a.createdAt) - new Date(b.createdAt));
      for (const d of list.slice(1)) merges.push({ from: d._id, into: list[0]._id, sales: salesOf(d) });
    }

    console.log(`\n${biz.name}: ${products.length} products`);
    console.log(`  real duplicates to merge: ${merges.length} (sales to move: ${merges.reduce((s, m) => s + m.sales, 0)})`);
    console.log(`  junk products to delete: ${junk.length}`);
    if (!APPLY) continue;

    for (const m of merges) {
      await Sale.updateMany({ business: biz._id, product: m.from }, { product: m.into });
      await InventoryLog.updateMany({ business: biz._id, product: m.from }, { product: m.into });
    }
    const delIds = [...merges.map((m) => m.from), ...junk.map((j) => j._id)];
    if (delIds.length) {
      await InventoryLog.deleteMany({ business: biz._id, product: { $in: junk.map((j) => j._id) } });
      const res = await Product.deleteMany({ business: biz._id, _id: { $in: delIds } });
      console.log(`  deleted ${res.deletedCount} products`);
    }
  }
  console.log(APPLY ? "\nDone. Changes applied." : "\nDry run only. Add --apply to make changes.");
  await mongoose.disconnect();
  process.exit(0);
}
main().catch((e) => { console.error("ERROR:", e.message); process.exit(1); });
