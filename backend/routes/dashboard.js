const express = require("express");
const router = express.Router();
const { getSummary, streamSummary } = require("../controllers/dashboardController");
const { protect, requireBusiness } = require("../middleware/auth");

// EventSource cannot send custom headers, so the stream route accepts the
// token and business id as query parameters and maps them onto the normal
// headers before the standard auth middleware runs.
function streamAuthShim(req, res, next) {
  if (!req.headers.authorization && req.query.token) {
    req.headers.authorization = `Bearer ${req.query.token}`;
  }
  if (!req.headers["x-business-id"] && req.query.businessId) {
    req.headers["x-business-id"] = String(req.query.businessId);
  }
  next();
}

router.get("/stream", streamAuthShim, protect, requireBusiness, streamSummary);

router.use(protect, requireBusiness);
router.get("/summary", getSummary);

module.exports = router;
