const express = require("express");
const router = express.Router();
const { getStorefront, chat } = require("../controllers/publicController");
const { submitReview } = require("../controllers/reviewController");
const { placeOrder, listMyOrders, cancelMyOrder } = require("../controllers/orderController");
const { protectCustomer } = require("../middleware/customerAuth");

router.get("/:businessId", getStorefront);
router.post("/:businessId/chat", protectCustomer, chat);
router.post("/:businessId/products/:productId/reviews", protectCustomer, submitReview);
router.post("/:businessId/orders", protectCustomer, placeOrder);
router.get("/:businessId/orders/mine", protectCustomer, listMyOrders);
router.post("/:businessId/orders/:orderNumber/cancel", protectCustomer, cancelMyOrder);

module.exports = router;
