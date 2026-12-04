const mongoose = require("mongoose");

// API keys let external systems (POS, e-commerce, scripts) push data into one
// business. Only a SHA-256 hash of the key is stored, never the key itself.
const integrationKeySchema = new mongoose.Schema(
  {
    business: { type: mongoose.Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    prefix: { type: String, required: true }, // first chars shown in the UI, e.g. rm_live_a1b2
    keyHash: { type: String, required: true, unique: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    lastUsedAt: { type: Date },
    revoked: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("IntegrationKey", integrationKeySchema);
