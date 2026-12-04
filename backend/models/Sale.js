const mongoose = require("mongoose");

const saleSchema = new mongoose.Schema(
  {
    business: { type: mongoose.Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    quantity: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
    discount: { type: Number, min: 0, default: 0 },
    customer: { type: String, trim: true, default: "" },
    employee: { type: String, trim: true, default: "" },
    date: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true }
);

saleSchema.index({ business: 1, date: -1 });

saleSchema.virtual("total").get(function () {
  return Math.max(this.quantity * this.price - (this.discount || 0), 0);
});

saleSchema.set("toJSON", { virtuals: true });

module.exports = mongoose.model("Sale", saleSchema);
