const express=require("express");
const router=express.Router();
const {alerts}=require("../controllers/alertController");
const {protect,requireBusiness}=require("../middleware/auth");
router.use(protect,requireBusiness);
router.get("/",alerts);
module.exports=router;
