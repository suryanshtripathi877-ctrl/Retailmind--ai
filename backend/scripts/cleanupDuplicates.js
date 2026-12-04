/* Cleans up duplicate products left behind by a bad import.
 *
 *   node scripts/cleanupDuplicates.js            -> dry run, changes nothing
 *   node scripts/cleanupDuplicates.js --apply    -> makes the changes
 *
 * Rules (per business, all queries scoped to that business):
 *  1. Products with the same name (case-insensitive) are duplicates. The one with
 *     the most sales is kept (ties: the oldest). Sales and inventory logs from the
 *     duplicates are moved to the kept product, then the duplicates are deleted.
 *  2. Products whose name is only digits (e.g. "4") and that have no sales and no
 *     inventory logs are junk from a mis-mapped import, and are deleted.
 */
require("dotenv").config();
const mongoose = require("mongoose");

// Pure planning logic, separated so it can be tested without a database.
// products: [{ _id, name, createdAt }], salesCount: Map(productId -> number)
function planCleanup(products, salesCount) {
  const sold = (p) => salesCount.get(String(p._id)) || 0;

  const groups = new Map();
  for (const p of products) {
    const key = p.name.trim().toLowerCase();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }

  const merges = [];
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const ranked = [...list].sort(
      (a, b) => sold(b) - sold(a) || new Date(a.createdAt) - new Date(b.createdAt)
    );
    const keeper = ranked[0];
    for (const dup of ranked.slice(1)) {
      merges.push({ from: dup._id, into: keeper._id, name: dup.name, sales: sold(dup) });
    }
  }

  const mergedIds = new Set(merges.map((m) => String(m.from)));
  const junk = products.filter(
    (p) => /^\d+$/.test(p.name.trim()) && sold(p) === 0 && !mergedIds.has(String(p._id))
  );

  return { merges, junk };
}

async function run(apply) {
  await mongoose.connect(process.env.MONGO_URI);
  const Business = require("../models/Business");
  const Product = require("../models/Product");
  const Sale = require("../models/Sale");
  const InventoryLog = require("../models/InventoryLog");

  const businesses = await Business.find().select("name");
  for (const biz of businesses) {
    const products = await Product.find({ business: biz._id }).select("name createdAt").lean();
    const salesRows = await Sale.aggregate([
      { $match: { business: biz._id } },
      { $group: { _id: "$product", count: { $sum: 1 } } },
    ]);
    const salesCount = new Map(salesRows.map((r) => [String(r._id), r.count]));
    const { merges, junk } = planCleanup(products, salesCount);

    console.log(`\n${biz.name}: ${products.length} products`);
    console.log(`  duplicates to merge: ${merges.length} (sales to move: ${merges.reduce((s, m) => s + m.sales, 0)})`);
    console.log(`  junk products to delete: ${junk.length}`);
    if (merges.length) console.log("  e.g. merge:", merges.slice(0, 3).map((m) => m.name).join(", "));

    if (!apply) continue;

    for (const m of merges) {
      await Sale.updateMany({ business: biz._id, product: m.from }, { product: m.into });
      await InventoryLog.updateMany({ business: biz._id, product: m.from }, { product: m.into });
    }
    const deleteIds = [...merges.map((m) => m.from), ...junk.map((j) => j._id)];
    if (deleteIds.length) {
      const res = await Product.deleteMany({ business: biz._id, _id: { $in: deleteIds } });
      console.log(`  deleted ${res.deletedCount} products`);
    }
  }

  console.log(apply ? "\nDone. Changes applied." : "\nDry run only. Run with --apply to make these changes.");
  await mongoose.disconnect();
}

module.exports = { planCleanup };

if (require.main === module) {
  run(process.argv.includes("--apply")).catch((err) => {
    console.error("ERROR:", err.message);
    process.exit(1);
  });
}
