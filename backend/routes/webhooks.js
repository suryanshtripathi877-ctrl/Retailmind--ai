const express = require("express");
const router = express.Router();
const { apiKeyAuth } = require("../middleware/apiKey");
const { createSales } = require("../controllers/webhookController");

router.post("/sales", apiKeyAuth, createSales);

module.exports = router;
