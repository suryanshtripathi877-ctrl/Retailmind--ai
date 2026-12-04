const asyncHandler = require("express-async-handler");
const crypto = require("crypto");
const IntegrationKey = require("../models/IntegrationKey");
const { hashKey } = require("../middleware/apiKey");
const Business = require("../models/Business");

// @route GET /api/integrations/shop
const getShop = asyncHandler(async (req, res) => {
  const biz = await Business.findById(req.businessId).select("name customerChatEnabled");
  if (!biz) {
    res.status(404);
    throw new Error("Business not found.");
  }
  res.json({
    name: biz.name,
    shopPath: `/shop/${biz._id}/login`,
    chatEnabled: biz.customerChatEnabled !== false,
  });
});

// @route PATCH /api/integrations/shop   body: { chatEnabled: true|false }
const updateShop = asyncHandler(async (req, res) => {
  if (typeof req.body.chatEnabled !== "boolean") {
    res.status(400);
    throw new Error("chatEnabled must be true or false.");
  }
  await Business.findByIdAndUpdate(req.businessId, { customerChatEnabled: req.body.chatEnabled });
  res.json({ chatEnabled: req.body.chatEnabled });
});

// @route GET /api/integrations/keys
const listKeys = asyncHandler(async (req, res) => {
  const keys = await IntegrationKey.find({ business: req.businessId, revoked: false })
    .sort({ createdAt: -1 })
    .select("name prefix lastUsedAt createdAt");
  res.json({ keys });
});

// @route POST /api/integrations/keys   body: { name }
// The full key is returned ONCE here and cannot be retrieved later.
const createKey = asyncHandler(async (req, res) => {
  const name = String(req.body.name || "").trim();
  if (!name) {
    res.status(400);
    throw new Error("Give the integration a name, for example 'POS Counter 1'.");
  }

  const key = `rm_live_${crypto.randomBytes(24).toString("hex")}`;
  const record = await IntegrationKey.create({
    business: req.businessId,
    name,
    prefix: key.slice(0, 12),
    keyHash: hashKey(key),
    createdBy: req.user._id,
  });

  res.status(201).json({
    id: record._id,
    name: record.name,
    prefix: record.prefix,
    key,
    note: "Copy this key now. It will not be shown again.",
  });
});

// @route DELETE /api/integrations/keys/:id   (revokes the key)
const revokeKey = asyncHandler(async (req, res) => {
  const record = await IntegrationKey.findOne({ _id: req.params.id, business: req.businessId });
  if (!record) {
    res.status(404);
    throw new Error("Key not found.");
  }
  record.revoked = true;
  await record.save();
  res.json({ message: "Key revoked." });
});

module.exports = { listKeys, createKey, revokeKey, getShop, updateShop };
