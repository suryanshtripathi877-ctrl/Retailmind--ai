const asyncHandler=require("express-async-handler");
const Product=require("../models/Product");
const ml=require("../utils/mlForecastEngine");
const engine=require("../utils/aiEngine");
const alerts=asyncHandler(async(req,res)=>{
 const products=await Product.find({business:req.businessId});
 const forecasts=await Promise.all(products.map(p=>ml.forecastProduct(req.businessId,p,30)));
 const items=[];
 for(const f of forecasts){
   const stockout=f.next7Days>0?Math.min(1,Math.max(0,(f.next7Days-f.currentStock)/f.next7Days)):0;
   if(stockout>=.3) items.push({type:"STOCKOUT",severity:stockout>=.7?"HIGH":"MEDIUM",product:f.product,productId:f.productId,message:`${f.product} may run out within 7 days.`,stock:f.currentStock,forecast7d:f.next7Days,probability:Number(stockout.toFixed(2))});
   if(f.currentStock<=5) items.push({type:"LOW_STOCK",severity:"HIGH",product:f.product,productId:f.productId,message:`${f.product} has only ${f.currentStock} units remaining.`});
 }
 const anomaly=await engine.detectAnomalies(req.businessId,30);
 anomaly.billingAnomalies.slice(0,5).forEach(a=>items.push({type:"ANOMALY",severity:a.risk,product:a.product,productId:a.transactionId,message:`Unusual billing transaction detected for ${a.product}.`,amount:a.amount}));
 res.json({implemented:true,alerts:items});
});
module.exports={alerts};
