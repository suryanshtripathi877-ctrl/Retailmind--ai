const asyncHandler = require("express-async-handler");
const Business = require("../models/Business");
const Membership = require("../models/Membership");

// @route POST /api/business
// Creates a new business and makes the creator its owner. This is Phase 3
// onboarding: name -> type -> location -> stores -> currency -> done.
const createBusiness = asyncHandler(async (req, res) => {
  const { name, type, location, numberOfStores, currency } = req.body;

  if (!name || !type || !location) {
    res.status(400);
    throw new Error("Business name, type and location are required.");
  }
  if (!Business.TYPES.includes(type)) {
    res.status(400);
    throw new Error(`Business type must be one of: ${Business.TYPES.join(", ")}`);
  }

  const business = await Business.create({
    name,
    type,
    location,
    numberOfStores: numberOfStores || 1,
    currency: currency || "INR",
    owner: req.user._id,
    setupComplete: true,
  });

  await Membership.create({
    business: business._id,
    user: req.user._id,
    role: "owner",
  });

  res.status(201).json({ business });
});

// @route GET /api/business
const listMyBusinesses = asyncHandler(async (req, res) => {
  const memberships = await Membership.find({ user: req.user._id }).populate("business");
  const businesses = memberships.map((m) => ({
    id: m.business._id,
    name: m.business.name,
    type: m.business.type,
    location: m.business.location,
    numberOfStores: m.business.numberOfStores,
    currency: m.business.currency,
    role: m.role,
    setupComplete: m.business.setupComplete,
  }));
  res.json({ businesses });
});

// @route GET /api/business/:id/members
const listMembers = asyncHandler(async (req, res) => {
  const members = await Membership.find({ business: req.businessId }).populate(
    "user",
    "name email"
  );
  res.json({
    members: members.map((m) => ({
      id: m._id,
      role: m.role,
      user: m.user,
    })),
  });
});

// @route POST /api/business/:id/members  (owner/manager only - invite by email)
const inviteMember = asyncHandler(async (req, res) => {
  const User = require("../models/User");
  const { email, role } = req.body;

  if (!email || !["manager", "staff"].includes(role)) {
    res.status(400);
    throw new Error("A valid email and role (manager or staff) are required.");
  }

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    res.status(404);
    throw new Error("No RetailMind account exists with that email yet. Ask them to register first.");
  }

  const existing = await Membership.findOne({ business: req.businessId, user: user._id });
  if (existing) {
    res.status(409);
    throw new Error("This user is already a member of the business.");
  }

  const membership = await Membership.create({ business: req.businessId, user: user._id, role });
  res.status(201).json({ membership });
});

// @route PUT /api/business/members/:membershipId  (owner only - change role)
const updateMemberRole = asyncHandler(async (req, res) => {
  const { role } = req.body;
  if (!["owner", "manager", "staff"].includes(role)) {
    res.status(400);
    throw new Error("Role must be owner, manager or staff.");
  }

  const membership = await Membership.findOne({ _id: req.params.membershipId, business: req.businessId });
  if (!membership) {
    res.status(404);
    throw new Error("Member not found.");
  }

  if (membership.role === "owner" && role !== "owner") {
    const ownerCount = await Membership.countDocuments({ business: req.businessId, role: "owner" });
    if (ownerCount <= 1) {
      res.status(409);
      throw new Error("A business must have at least one owner.");
    }
  }

  membership.role = role;
  await membership.save();
  res.json({ membership });
});

// @route DELETE /api/business/members/:membershipId  (owner/manager only)
const removeMember = asyncHandler(async (req, res) => {
  const membership = await Membership.findOne({ _id: req.params.membershipId, business: req.businessId });
  if (!membership) {
    res.status(404);
    throw new Error("Member not found.");
  }

  if (membership.role === "owner") {
    const ownerCount = await Membership.countDocuments({ business: req.businessId, role: "owner" });
    if (ownerCount <= 1) {
      res.status(409);
      throw new Error("A business must have at least one owner. Promote someone else first.");
    }
  }

  await membership.deleteOne();
  res.json({ message: "Member removed." });
});

module.exports = {
  createBusiness,
  listMyBusinesses,
  listMembers,
  inviteMember,
  updateMemberRole,
  removeMember,
};
