const express = require("express");
const router = express.Router();
const { listStores, createStore, updateStore, deleteStore } = require("../controllers/storeController");
const { protect, requireBusiness, requireRole } = require("../middleware/auth");

router.use(protect, requireBusiness);

router.get("/", listStores);
router.post("/", requireRole("owner", "manager"), createStore);
router.put("/:id", requireRole("owner", "manager"), updateStore);
router.delete("/:id", requireRole("owner", "manager"), deleteStore);

module.exports = router;
