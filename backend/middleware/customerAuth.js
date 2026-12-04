const jwt = require("jsonwebtoken");
const asyncHandler = require("express-async-handler");
const Customer = require("../models/Customer");

// Accepts only tokens issued to customers (role: "customer"). Owner tokens are rejected.
const protectCustomer = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.split(" ")[1] : null;
  if (!token) {
    res.status(401);
    throw new Error("Please log in to continue.");
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    res.status(401);
    throw new Error("Your session has expired. Please log in again.");
  }

  if (decoded.role !== "customer") {
    res.status(401);
    throw new Error("Please log in to continue.");
  }

  const customer = await Customer.findById(decoded.id).select("-passwordHash");
  if (!customer) {
    res.status(401);
    throw new Error("Please log in to continue.");
  }
  req.customer = customer;
  next();
});

module.exports = { protectCustomer };
