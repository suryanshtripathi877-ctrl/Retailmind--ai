const mongoose = require("mongoose");

// Fixed-window rate limit stored in MongoDB, so limits survive a server restart.
// Old windows are removed automatically by the expireAt TTL index.
const hitSchema = new mongoose.Schema({
  key: { type: String, required: true },
  windowStart: { type: Date, required: true },
  count: { type: Number, default: 0 },
  expireAt: { type: Date, required: true },
});
hitSchema.index({ key: 1, windowStart: 1 }, { unique: true });
hitSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

const RateHit = mongoose.models.RateHit || mongoose.model("RateHit", hitSchema);

// Returns true if this hit is within the limit, false if it is over.
async function allow(key, limit, windowMs) {
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
  const update = {
    $inc: { count: 1 },
    $setOnInsert: { expireAt: new Date(windowStart.getTime() + windowMs * 2) },
  };
  let doc;
  try {
    doc = await RateHit.findOneAndUpdate({ key, windowStart }, update, { upsert: true, new: true });
  } catch (err) {
    if (err.code !== 11000) throw err; // two requests created the window at once: retry once
    doc = await RateHit.findOneAndUpdate({ key, windowStart }, { $inc: { count: 1 } }, { new: true });
  }
  return doc.count <= limit;
}

module.exports = { allow, RateHit };
