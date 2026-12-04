const asyncHandler = require("express-async-handler");
const mongoose = require("mongoose");
const Review = require("../models/Review");
const Product = require("../models/Product");

// @route POST /api/public/:businessId/products/:productId/reviews   (customer login)
const submitReview = asyncHandler(async (req, res) => {
  const { businessId, productId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(businessId) || !mongoose.Types.ObjectId.isValid(productId)) {
    res.status(404);
    throw new Error("Product not found.");
  }

  const product = await Product.findOne({ business: businessId, _id: productId }).select("_id");
  if (!product) {
    res.status(404);
    throw new Error("Product not found.");
  }

  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400);
    throw new Error("Rating 1 se 5 ke beech honi chahiye.");
  }
  const comment = String(req.body.comment || "").trim().slice(0, 500);

  await Review.findOneAndUpdate(
    { product: product._id, customer: req.customer._id },
    {
      business: businessId,
      product: product._id,
      customer: req.customer._id,
      customerName: req.customer.name,
      rating,
      comment,
      status: "pending",
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  res.status(201).json({ message: "Review submit ho gaya. Owner approve karega, phir ye shop par dikhega." });
});

// @route GET /api/reviews?status=pending   (owner/manager)
const listReviews = asyncHandler(async (req, res) => {
  const status = ["pending", "approved", "rejected"].includes(req.query.status) ? req.query.status : "pending";
  const reviews = await Review.find({ business: req.businessId, status })
    .populate("product", "name")
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();
  res.json({
    reviews: reviews.map((r) => ({
      id: r._id,
      productName: r.product?.name || "(deleted product)",
      customerName: r.customerName,
      rating: r.rating,
      comment: r.comment,
      status: r.status,
      createdAt: r.createdAt,
    })),
  });
});

// @route PATCH /api/reviews/:id   body: { status: "approved" | "rejected" | "pending" }
const updateReviewStatus = asyncHandler(async (req, res) => {
  const status = req.body.status;
  if (!["pending", "approved", "rejected"].includes(status)) {
    res.status(400);
    throw new Error("Status must be approved, rejected or pending.");
  }
  const review = await Review.findOneAndUpdate(
    { _id: req.params.id, business: req.businessId },
    { status },
    { new: true }
  );
  if (!review) {
    res.status(404);
    throw new Error("Review not found.");
  }
  res.json({ id: review._id, status: review.status });
});

module.exports = { submitReview, listReviews, updateReviewStatus };
