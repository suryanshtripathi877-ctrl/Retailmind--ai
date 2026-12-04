const express=require("express");
const router=express.Router();
const {excel,pdf}=require("../controllers/reportController");
const {protect,requireBusiness}=require("../middleware/auth");
router.use(protect,requireBusiness);
router.get("/excel",excel);
router.get("/pdf",pdf);
module.exports=router;
