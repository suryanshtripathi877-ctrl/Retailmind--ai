const asyncHandler = require("express-async-handler");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Membership = require("../models/Membership");
const Business = require("../models/Business");
const generateToken = require("../utils/generateToken");

// @route POST /api/auth/register
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    res.status(400);
    throw new Error("Name, email and password are all required.");
  }
  if (password.length < 8) {
    res.status(400);
    throw new Error("Password must be at least 8 characters.");
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    res.status(409);
    throw new Error("An account with this email already exists.");
  }

  const salt = await bcrypt.genSalt(12);
  const passwordHash = await bcrypt.hash(password, salt);

  const user = await User.create({ name, email, passwordHash });

  res.status(201).json({
    user: user.toSafeObject(),
    token: generateToken(user._id),
    businesses: [],
  });
});

// @route POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400);
    throw new Error("Email and password are required.");
  }

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user || !(await user.comparePassword(password))) {
    res.status(401);
    throw new Error("Invalid email or password.");
  }

  const memberships = await Membership.find({ user: user._id }).populate("business");
  const businesses = memberships.map((m) => ({
    id: m.business._id,
    name: m.business.name,
    type: m.business.type,
    role: m.role,
    setupComplete: m.business.setupComplete,
  }));

  res.json({
    user: user.toSafeObject(),
    token: generateToken(user._id),
    businesses,
  });
});

// @route GET /api/auth/me
const me = asyncHandler(async (req, res) => {
  const memberships = await Membership.find({ user: req.user._id }).populate("business");
  const businesses = memberships.map((m) => ({
    id: m.business._id,
    name: m.business.name,
    type: m.business.type,
    role: m.role,
    setupComplete: m.business.setupComplete,
  }));

  res.json({ user: req.user.toSafeObject(), businesses });
});

// @route PATCH /api/auth/password   body: { currentPassword, newPassword }
const changePassword = asyncHandler(async (req, res) => {
  const currentPassword = String(req.body.currentPassword || "");
  const newPassword = String(req.body.newPassword || "");
  if (!currentPassword || !newPassword) {
    res.status(400);
    throw new Error("Current aur naya password dono daalein.");
  }
  if (newPassword.length < 8) {
    res.status(400);
    throw new Error("Naya password kam se kam 8 characters ka hona chahiye.");
  }
  if (newPassword === currentPassword) {
    res.status(400);
    throw new Error("Naya password purane se alag hona chahiye.");
  }
  const user = await User.findById(req.user._id);
  if (!user || !(await user.comparePassword(currentPassword))) {
    res.status(401);
    throw new Error("Current password galat hai.");
  }
  const salt = await bcrypt.genSalt(12);
  user.passwordHash = await bcrypt.hash(newPassword, salt);
  await user.save();
  res.json({ message: "Password badal gaya." });
});

module.exports = { register, login, me, changePassword };
