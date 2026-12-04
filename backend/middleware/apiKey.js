const crypto = require("crypto");
const asyncHandler = require("express-async-handler");
const IntegrationKey = require("../models/IntegrationKey");

const hashKey = (key) => crypto.createHash("sha256").update(key).digest("hex");

// Authenticates machine-to-machine requests via the X-API-Key header and sets
// req.businessId, so the rest of the request is scoped to that business.
const apiKeyAuth = asyncHandler(async (req, res, next) => {
  const key = req.headers["x-api-key"];
  if (!key) {
    res.status(401);
    throw new Error("Missing X-API-Key header.");
  }

  const record = await IntegrationKey.findOne({ keyHash: hashKey(String(key)), revoked: false });
  if (!record) {
    res.status(401);
    throw new Error("Invalid or revoked API key.");
  }

  record.lastUsedAt = new Date();
  record.save().catch(() => {}); // non-blocking: usage stamp only
  req.businessId = String(record.business);
  req.integrationKeyId = String(record._id);
  next();
});

module.exports = { apiKeyAuth, hashKey };
