const asyncHandler = require("express-async-handler");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Customer = require("../models/Customer");

const sign = (customer) =>
  jwt.sign({ id: String(customer._id), role: "customer" }, process.env.JWT_SECRET, { expiresIn: "7d" });
const publicCustomer = (c) => ({ id: c._id, name: c.name, email: c.email });

// @route POST /api/customer/register   body: { name, email, password }
const register = asyncHandler(async (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");

  if (!name || !email || password.length < 6) {
    res.status(400);
    throw new Error("Naam, email aur kam se kam 6 character ka password dein.");
  }
  if (await Customer.findOne({ email })) {
    res.status(409);
    throw new Error("Is email se account pehle se hai. Login karein.");
  }

  const customer = await Customer.create({ name, email, passwordHash: await bcrypt.hash(password, 10) });
  res.status(201).json({ token: sign(customer), customer: publicCustomer(customer) });
});

// @route POST /api/customer/login   body: { email, password }
const login = asyncHandler(async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");

  const customer = email ? await Customer.findOne({ email }).select("+passwordHash") : null;
  const ok = customer && password && (await bcrypt.compare(password, customer.passwordHash));
  if (!ok) {
    res.status(401);
    throw new Error("Email ya password galat hai.");
  }
  res.json({ token: sign(customer), customer: publicCustomer(customer) });
});

// @route GET /api/customer/me
const me = asyncHandler(async (req, res) => {
  res.json({ customer: publicCustomer(req.customer) });
});

module.exports = { register, login, me };
