const express = require("express");
const router = express.Router();
const { protect, requireBusiness, requireRole } = require("../middleware/auth");
const { listKeys, createKey, revokeKey, getShop, updateShop } = require("../controllers/integrationController");

router.use(protect, requireBusiness, requireRole("owner", "manager"));

router.get("/keys", listKeys);
router.post("/keys", createKey);
router.delete("/keys/:id", revokeKey);
router.get("/shop", getShop);
router.patch("/shop", updateShop);

module.exports = router;
