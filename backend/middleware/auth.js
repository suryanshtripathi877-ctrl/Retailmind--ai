const jwt = require("jsonwebtoken");
const asyncHandler = require("express-async-handler");
const User = require("../models/User");
const Membership = require("../models/Membership");

// Verifies the JWT and attaches the logged-in user to req.user
const protect = asyncHandler(async (req, res, next) => {
  let token;
  const header = req.headers.authorization;

  if (header && header.startsWith("Bearer ")) {
    token = header.split(" ")[1];
  }

  if (!token) {
    res.status(401);
    throw new Error("Not authorized. No token provided.");
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("-passwordHash");
    if (!user) {
      res.status(401);
      throw new Error("Not authorized. User no longer exists.");
    }
    req.user = user;
    next();
  } catch (err) {
    res.status(401);
    throw new Error("Not authorized. Token invalid or expired.");
  }
});

// Resolves which business the request is scoped to (from header or query),
// confirms the logged-in user is a member of it, and attaches both to req.
// This is the core of the multi-tenant data isolation: every business-scoped
// route MUST go through this so Business A can never touch Business B's data.
const requireBusiness = asyncHandler(async (req, res, next) => {
  const businessId = req.headers["x-business-id"] || req.query.businessId || req.body.businessId;

  if (!businessId) {
    res.status(400);
    throw new Error("No business selected. Pass X-Business-Id header.");
  }

  const membership = await Membership.findOne({
    business: businessId,
    user: req.user._id,
  });

  if (!membership) {
    res.status(403);
    throw new Error("You do not have access to this business.");
  }

  req.businessId = businessId;
  req.membershipRole = membership.role;
  next();
});

// Restricts a route to specific roles within the active business
const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.membershipRole || !roles.includes(req.membershipRole)) {
      res.status(403);
      throw new Error(`This action requires one of these roles: ${roles.join(", ")}`);
    }
    next();
  };
};

module.exports = { protect, requireBusiness, requireRole };
