const asyncHandler = require("express-async-handler");
const { parse } = require("csv-parse/sync");
const XLSX = require("xlsx");
const Product = require("../models/Product");
const Sale = require("../models/Sale");

// Known target fields we can map incoming spreadsheet columns onto, plus the
// header aliases we recognize automatically (Phase 4's "intelligent column
// mapping": "Units Sold" -> Quantity, "Item Name" -> Product Name, etc).
const PRODUCT_TARGETS = {
  name: ["name", "product name", "item name", "product", "item", "medicine name", "medicine", "drug name", "brand name"],
  category: ["category", "type", "product category"],
  price: ["price", "selling price", "unit price", "mrp"],
  cost: ["cost", "cost price", "purchase price"],
  stock: ["stock", "quantity", "qty", "current stock", "units"],
  supplier: ["supplier", "vendor", "manufacturer", "company", "manufacturer name"],
  sku: ["sku", "code", "product code"],
  photoUrl: ["image url", "image", "photo url", "photo"],
};

const SALE_TARGETS = {
  product: ["product", "product name", "item", "item name"],
  quantity: ["quantity", "units sold", "qty", "units"],
  price: ["price", "sale price", "unit price"],
  discount: ["discount", "discount amount"],
  customer: ["customer", "customer name", "buyer"],
  employee: ["employee", "staff", "sold by", "cashier"],
  date: ["date", "sale date", "transaction date"],
};

function normalize(header) {
  return String(header).trim().toLowerCase();
}

function autoMap(headers, targets) {
  const mapping = {};
  const normalizedHeaders = headers.map(normalize);

  Object.entries(targets).forEach(([field, aliases]) => {
    const idx = normalizedHeaders.findIndex((h) => aliases.includes(h));
    if (idx !== -1) mapping[field] = headers[idx];
  });

  return mapping;
}

function parseBuffer(buffer, filename) {
  if (filename.toLowerCase().endsWith(".csv")) {
    const records = parse(buffer, { columns: true, skip_empty_lines: true, trim: true });
    return records;
  }
  // xlsx / xls
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  return XLSX.utils.sheet_to_json(sheet, { defval: "" });
}

// @route POST /api/import/preview
// Accepts a file + "kind" (products|sales), returns detected headers,
// a suggested column mapping, and the first few rows so the frontend can
// show a mapping-confirmation screen before anything is written to the DB.
const previewImport = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error("No file uploaded. Attach a CSV or Excel file as 'file'.");
  }
  const { kind } = req.body;
  if (!["products", "sales"].includes(kind)) {
    res.status(400);
    throw new Error("kind must be 'products' or 'sales'.");
  }

  const rows = parseBuffer(req.file.buffer, req.file.originalname);
  if (!rows.length) {
    res.status(400);
    throw new Error("The file appears to be empty.");
  }

  const headers = Object.keys(rows[0]);
  const targets = kind === "products" ? PRODUCT_TARGETS : SALE_TARGETS;
  const suggestedMapping = autoMap(headers, targets);

  res.json({
    headers,
    availableFields: Object.keys(targets),
    suggestedMapping,
    preview: rows.slice(0, 5),
    totalRows: rows.length,
  });
});

// @route POST /api/import/commit
// Accepts the file again plus a confirmed mapping ({ targetField: sourceHeader })
// and writes every row to the DB. In a production build the file would be
// staged from the preview step instead of re-uploaded; kept simple here.
const commitImport = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error("No file uploaded.");
  }
  const { kind } = req.body;
  const mapping = JSON.parse(req.body.mapping || "{}");

  if (!["products", "sales"].includes(kind)) {
    res.status(400);
    throw new Error("kind must be 'products' or 'sales'.");
  }

  const rows = parseBuffer(req.file.buffer, req.file.originalname);
  let created = 0;
  let skipped = 0;

  if (kind === "products") {
    for (const row of rows) {
      const name = mapping.name ? String(row[mapping.name] || "").trim() : "";
      // Price is optional: a catalogue without prices (e.g. a medicine list) imports at 0,
      // and the owner sets prices later. A price that is present but not a number is skipped.
      const rawPrice = mapping.price ? row[mapping.price] : undefined;
      const hasPrice = rawPrice !== undefined && String(rawPrice).trim() !== "";
      const price = hasPrice ? Number(rawPrice) : 0;
      if (!name || Number.isNaN(price)) {
        skipped++;
        continue;
      }

      const fields = {
        category: (mapping.category && row[mapping.category]) || "Uncategorized",
        price,
        cost: Number(row[mapping.cost]) || 0,
        stock: Number(row[mapping.stock]) || 0,
        supplier: (mapping.supplier && row[mapping.supplier]) || "",
        sku: (mapping.sku && row[mapping.sku]) || "",
      };
      if (mapping.photoUrl && row[mapping.photoUrl]) fields.photoUrl = String(row[mapping.photoUrl]).trim();

      // Same name in this business = update the existing product, so re-importing never duplicates.
      const existing = await Product.findOne({
        business: req.businessId,
        name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
      });
      if (existing) {
        Object.assign(existing, fields);
        await existing.save();
      } else {
        await Product.create({ business: req.businessId, name, ...fields });
      }
      created++;
    }
  } else {
    for (const row of rows) {
      const productName = row[mapping.product];
      const quantity = Number(row[mapping.quantity]);
      if (!productName || Number.isNaN(quantity)) {
        skipped++;
        continue;
      }
      const productDoc = await Product.findOne({
        business: req.businessId,
        name: new RegExp(`^${String(productName).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
      });
      if (!productDoc) {
        skipped++;
        continue;
      }
      await Sale.create({
        business: req.businessId,
        product: productDoc._id,
        quantity,
        price: Number(row[mapping.price]) || productDoc.price,
        discount: Number(row[mapping.discount]) || 0,
        customer: row[mapping.customer] || "",
        employee: row[mapping.employee] || "",
        date: row[mapping.date] ? new Date(row[mapping.date]) : new Date(),
      });
      created++;
    }
  }

  res.json({ created, skipped, total: rows.length });
});

module.exports = { previewImport, commitImport };
