const mongoose = require("mongoose");

// Customers are separate from owner/staff (User). They log in to the storefront
// and chat with the shop assistant. They never see owner dashboards.
const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Customer", customerSchema);
