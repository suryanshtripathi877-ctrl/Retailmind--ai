const express = require("express");
const router = express.Router();
const {
  forecast,
  inventoryIntelligence,
  anomalies,
  diagnosis,
  growthAdvisor,
  copilot,
  simulate,
} = require("../controllers/aiController");
const { protect, requireBusiness } = require("../middleware/auth");

router.use(protect, requireBusiness);

router.get("/forecast", forecast);
router.get("/inventory-intelligence", inventoryIntelligence);
router.get("/anomalies", anomalies);
router.get("/diagnosis", diagnosis);
router.get("/growth-advisor", growthAdvisor);
router.post("/copilot", copilot);
router.post("/simulate", simulate);

module.exports = router;
