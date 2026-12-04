const express = require("express");
const router = express.Router();
const multer = require("multer");
const { previewImport, commitImport } = require("../controllers/importController");
const { protect, requireBusiness, requireRole } = require("../middleware/auth");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const ok = /\.(csv|xlsx|xls)$/i.test(file.originalname);
    cb(ok ? null : new Error("Only .csv, .xlsx or .xls files are supported."), ok);
  },
});

router.use(protect, requireBusiness, requireRole("owner", "manager"));

router.post("/preview", upload.single("file"), previewImport);
router.post("/commit", upload.single("file"), commitImport);

module.exports = router;
