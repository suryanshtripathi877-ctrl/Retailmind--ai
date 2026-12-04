const mongoose = require("mongoose");

const inventoryLogSchema = new mongoose.Schema(
  {
    business: { type: mongoose.Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    date: { type: Date, required: true, default: Date.now },
    openingStock: { type: Number, required: true, default: 0 },
    purchases: { type: Number, required: true, default: 0 },
    sales: { type: Number, required: true, default: 0 },
    closingStock: { type: Number, required: true, default: 0 },
  },
  { timestamps: true }
);

inventoryLogSchema.index({ business: 1, date: -1 });

module.exports = mongoose.model("InventoryLog", inventoryLogSchema);
