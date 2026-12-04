const express = require("express");
const router = express.Router();
const { listReviews, updateReviewStatus } = require("../controllers/reviewController");
const { protect, requireBusiness, requireRole } = require("../middleware/auth");

router.use(protect, requireBusiness, requireRole("owner", "manager"));
router.get("/", listReviews);
router.patch("/:id", updateReviewStatus);

module.exports = router;
