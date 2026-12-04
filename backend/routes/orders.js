const express = require("express");
const router = express.Router();
const { listOrders, updateOrderStatus } = require("../controllers/orderController");
const { protect, requireBusiness } = require("../middleware/auth");

// Every member (owner, manager, staff) can see and move orders along.
router.use(protect, requireBusiness);
router.get("/", listOrders);
router.patch("/:id/status", updateOrderStatus);

module.exports = router;
