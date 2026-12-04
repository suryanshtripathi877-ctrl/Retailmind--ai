const mongoose = require("mongoose");

const membershipSchema = new mongoose.Schema(
  {
    business: { type: mongoose.Schema.Types.ObjectId, ref: "Business", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["owner", "manager", "staff"], required: true, default: "staff" },
  },
  { timestamps: true }
);

// A user can only have one membership per business
membershipSchema.index({ business: 1, user: 1 }, { unique: true });

module.exports = mongoose.model("Membership", membershipSchema);
