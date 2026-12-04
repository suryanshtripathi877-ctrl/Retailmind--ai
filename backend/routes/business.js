const express = require("express");
const router = express.Router();
const {
  createBusiness,
  listMyBusinesses,
  listMembers,
  inviteMember,
  updateMemberRole,
  removeMember,
} = require("../controllers/businessController");
const { protect, requireBusiness, requireRole } = require("../middleware/auth");

router.use(protect);

router.post("/", createBusiness);
router.get("/", listMyBusinesses);
router.get("/members", requireBusiness, listMembers);
router.post("/members", requireBusiness, requireRole("owner", "manager"), inviteMember);
router.put("/members/:membershipId", requireBusiness, requireRole("owner"), updateMemberRole);
router.delete("/members/:membershipId", requireBusiness, requireRole("owner", "manager"), removeMember);

module.exports = router;
