const asyncHandler = require("express-async-handler");
const Sale = require("../models/Sale");

// CSV cell: wrap in quotes and double any quotes inside, so commas in names are safe.
const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

// @route GET /api/sales/export.csv?days=30   (owner/manager)
const exportSalesCsv = asyncHandler(async (req, res) => {
  const days = Math.min(Math.max(Number(req.query.days) || 30, 1), 365);
  const to = new Date();
  const from = new Date(to.getTime() - days * 86400000);

  const sales = await Sale.find({ business: req.businessId, date: { $gte: from, $lte: to } })
    .populate("product", "name category")
    .sort({ date: 1 })
    .lean();

  const header = ["Date", "Product", "Category", "Quantity", "Price", "Discount", "Revenue", "Customer", "Employee"];
  const lines = [header.map(cell).join(",")];
  for (const s of sales) {
    const revenue = s.quantity * s.price - (s.discount || 0);
    lines.push(
      [
        new Date(s.date).toISOString().slice(0, 10),
        s.product?.name || "(deleted product)",
        s.product?.category || "",
        s.quantity,
        s.price,
        s.discount || 0,
        revenue,
        s.customer || "",
        s.employee || "",
      ]
        .map(cell)
        .join(",")
    );
  }

  const stamp = to.toISOString().slice(0, 10);
  res.set({
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="sales-last-${days}-days-${stamp}.csv"`,
  });
  // BOM so Excel shows Hindi and rupee text correctly
  res.send("\uFEFF" + lines.join("\n"));
});

module.exports = { exportSalesCsv };
