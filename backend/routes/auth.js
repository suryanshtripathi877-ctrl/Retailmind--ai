const express = require("express");
const router = express.Router();
const { register, login, me, changePassword } = require("../controllers/authController");
const { loginLimit } = require("../middleware/loginLimit");
const { protect } = require("../middleware/auth");

router.post("/register", register);
router.post("/login", loginLimit, login);
router.patch("/password", protect, loginLimit, changePassword);
router.get("/me", protect, me);

module.exports = router;
