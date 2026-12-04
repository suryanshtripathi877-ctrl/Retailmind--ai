const express = require("express");
const router = express.Router();
const { listSales, createSale, deleteSale } = require("../controllers/saleController");
const { exportSalesCsv } = require("../controllers/exportController");
const { protect, requireBusiness, requireRole } = require("../middleware/auth");

router.use(protect, requireBusiness);

router.get("/", listSales);
router.get("/export.csv", requireRole("owner", "manager"), exportSalesCsv);
router.post("/", createSale);
router.delete("/:id", requireRole("owner", "manager"), deleteSale);

module.exports = router;
