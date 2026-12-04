const asyncHandler = require("express-async-handler");
const { allow } = require("../utils/dbRateLimit");

// Slows down password guessing: 10 attempts per IP every 15 minutes.
const loginLimit = asyncHandler(async (req, res, next) => {
  const ok = await allow(`login:${req.ip}`, 10, 15 * 60 * 1000);
  if (!ok) {
    res.status(429);
    throw new Error("Bahut zyada koshish ho gayi. 15 minute baad dobara try karein.");
  }
  next();
});

module.exports = { loginLimit };
