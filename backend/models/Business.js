const mongoose = require("mongoose");

const BUSINESS_TYPES = [
  "Supermarket",
  "Grocery",
  "Clothing",
  "Electronics",
  "Pharmacy",
  "Cosmetics",
  "Furniture",
  "General Retail",
];

const businessSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: BUSINESS_TYPES, required: true },
    location: { type: String, required: true, trim: true },
    numberOfStores: { type: Number, required: true, min: 1, default: 1 },
    currency: { type: String, required: true, default: "INR" },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    setupComplete: { type: Boolean, default: false },
    customerChatEnabled: { type: Boolean, default: true }, // owner can switch the shop assistant on/off
  },
  { timestamps: true }
);

businessSchema.statics.TYPES = BUSINESS_TYPES;

module.exports = mongoose.model("Business", businessSchema);
