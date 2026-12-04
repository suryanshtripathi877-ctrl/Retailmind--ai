const express = require("express");
const router = express.Router();
const { register, login, me } = require("../controllers/customerController");
const { protectCustomer } = require("../middleware/customerAuth");

router.post("/register", register);
router.post("/login", require("../middleware/loginLimit").loginLimit, login);
router.get("/me", protectCustomer, me);

module.exports = router;
