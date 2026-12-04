const express=require("express");
const router=express.Router();
const {lookup,scanSale}=require("../controllers/barcodeController");
const {protect,requireBusiness}=require("../middleware/auth");
router.use(protect,requireBusiness);
router.get("/lookup",lookup);
router.post("/sale",scanSale);
module.exports=router;
