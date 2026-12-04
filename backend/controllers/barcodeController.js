const asyncHandler=require("express-async-handler");
const Product=require("../models/Product");
const Sale=require("../models/Sale");
const lookup=asyncHandler(async(req,res)=>{
 const code=String(req.query.code||"").trim();
 if(!code){res.status(400);throw new Error("Barcode/SKU is required.");}
 const product=await Product.findOne({business:req.businessId,sku:code});
 if(!product){res.status(404);throw new Error("No product found for this barcode/SKU.");}
 res.json({product});
});
const scanSale=asyncHandler(async(req,res)=>{
 const {code,quantity=1,discount=0,customer="",employee=""}=req.body;
 const product=await Product.findOne({business:req.businessId,sku:String(code||"").trim()});
 if(!product){res.status(404);throw new Error("No product found for this barcode/SKU.");}
 if(Number(quantity)<=0){res.status(400);throw new Error("Quantity must be greater than zero.");}
 const sale=await Sale.create({business:req.businessId,product:product._id,quantity:Number(quantity),price:product.price,discount:Number(discount)||0,customer,employee});
 product.stock=Math.max(0,product.stock-Number(quantity));await product.save();
 res.status(201).json({sale,product});
});
module.exports={lookup,scanSale};
