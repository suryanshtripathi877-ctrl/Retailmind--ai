const express = require("express");
const router = express.Router();
const { listInventoryLogs, createInventoryLog } = require("../controllers/inventoryController");
const { protect, requireBusiness } = require("../middleware/auth");

router.use(protect, requireBusiness);

router.get("/", listInventoryLogs);
router.post("/", createInventoryLog);

module.exports = router;
