const express = require("express");
const router = express.Router();
const { exportBackup } = require("../controllers/backupController");
const { protect, requireBusiness, requireRole } = require("../middleware/auth");

router.use(protect, requireBusiness, requireRole("owner"));
router.get("/", exportBackup);

module.exports = router;
