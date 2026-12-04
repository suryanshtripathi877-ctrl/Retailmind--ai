const express = require("express");
const router = express.Router();
const multer = require("multer");
const {
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadProductPhoto,
  deleteProductPhoto,
} = require("../controllers/productController");
const { MAX_BYTES } = require("../utils/photoStore");
const { protect, requireBusiness, requireRole } = require("../middleware/auth");

router.use(protect, requireBusiness);

const photoUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES } }).single("photo");
const withPhoto = (req, res, next) =>
  photoUpload(req, res, (err) => {
    if (err) {
      res.status(400);
      return next(new Error(err.code === "LIMIT_FILE_SIZE" ? "Photo 2 MB se chhoti honi chahiye." : "Photo upload fail hua."));
    }
    next();
  });

router.get("/", listProducts);
router.get("/:id", getProduct);
router.post("/", requireRole("owner", "manager"), createProduct);
router.put("/:id", requireRole("owner", "manager"), updateProduct);
router.delete("/:id", requireRole("owner", "manager"), deleteProduct);
router.post("/:id/photo", requireRole("owner", "manager"), withPhoto, uploadProductPhoto);
router.delete("/:id/photo", requireRole("owner", "manager"), deleteProductPhoto);

module.exports = router;
