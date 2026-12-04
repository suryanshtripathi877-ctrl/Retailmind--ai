const express=require("express");
const router=express.Router();
const {forecast}=require("../controllers/forecastingController");
const {protect,requireBusiness}=require("../middleware/auth");
router.use(protect,requireBusiness);
router.get("/",forecast);
module.exports=router;
