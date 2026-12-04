const express = require("express");
const router = express.Router();
const { getReorder } = require("../controllers/reorderController");
const { protect, requireBusiness, requireRole } = require("../middleware/auth");

router.use(protect, requireBusiness, requireRole("owner", "manager"));
router.get("/", getReorder);

module.exports = router;
