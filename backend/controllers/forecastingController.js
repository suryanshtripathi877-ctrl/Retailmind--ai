const asyncHandler=require("express-async-handler");
const Product=require("../models/Product");
const ml=require("../utils/mlForecastEngine");

// Runs fn over items with at most `limit` in flight, so a large catalog does
// not start one Python process per product at the same time.
async function mapLimit(items,limit,fn){
  const out=new Array(items.length);
  let next=0;
  await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{
    while(next<items.length){const i=next++;out[i]=await fn(items[i]);}
  }));
  return out;
}

const forecast=asyncHandler(async(req,res)=>{
  const horizon=Math.max(7,Math.min(90,Number(req.query.horizon)||30));
  const productFilter=req.query.product?{_id:req.query.product,business:req.businessId}:{business:req.businessId};
  const products=await Product.find(productFilter);
  if(req.query.product && !products.length){res.status(404);throw new Error("Product not found.");}
  const forecasts=await mapLimit(products,4,p=>ml.forecastProduct(req.businessId,p,horizon));
  const mlOn=process.env.ML_ENGINE_ENABLED==="true";
  res.json({
    implemented:true,
    engine: mlOn ? "LightGBM/Prophet with statistical fallback" : "statistical baseline (ML engine disabled)",
    horizon,
    products:forecasts,
  });
});
module.exports={forecast};
