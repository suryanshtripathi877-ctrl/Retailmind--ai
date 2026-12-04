const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    business: { type: mongoose.Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    store: { type: mongoose.Schema.Types.ObjectId, ref: "Store", default: null },
    name: { type: String, required: true, trim: true },
    category: { type: String, trim: true, default: "Uncategorized" },
    price: { type: Number, required: true, min: 0 },
    cost: { type: Number, required: true, min: 0, default: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    supplier: { type: String, trim: true, default: "" },
    sku: { type: String, trim: true, default: "" },
    rating: { type: Number, min: 0, max: 5, default: null }, // set by owner, shown to customers
    photoUrl: { type: String, default: null },
  },
  { timestamps: true }
);

productSchema.index({ business: 1, name: 1 });

module.exports = mongoose.model("Product", productSchema);
