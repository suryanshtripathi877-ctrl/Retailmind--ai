const mongoose = require("mongoose");

const storeSchema = new mongoose.Schema(
  {
    business: { type: mongoose.Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    name: { type: String, required: true, trim: true },
    location: { type: String, trim: true, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

storeSchema.index({ business: 1, name: 1 });

module.exports = mongoose.model("Store", storeSchema);
