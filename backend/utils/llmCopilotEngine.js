/*
Optional LLM copilot. It is deliberately separate from the existing rule-based
copilot so RetailMind still works without an API key. When OPENAI_API_KEY is
set, call answer() from aiController/copilotEngine integration.
*/
const Sale=require("../models/Sale");
const Product=require("../models/Product");
async function analytics(businessId,kind){
 if(kind==="low_stock") return Product.find({business:businessId,stock:{$lte:5}}).select("name stock sku").limit(20).lean();
 if(kind==="top_products"){
  return Sale.aggregate([{$match:{business:businessId}},{$group:{_id:"$product",units:{$sum:"$quantity"},revenue:{$sum:{$subtract:[{$multiply:["$quantity","$price"]},"$discount"]}}}},{$sort:{revenue:-1}},{$limit:10},{$lookup:{from:"products",localField:"_id",foreignField:"_id",as:"product"}},{$unwind:"$product"},{$project:{_id:0,name:"$product.name",units:1,revenue:1}}]);
 }
 return {message:"Unknown analytics function"};
}
async function answer(businessId,question){
 if(!process.env.OPENAI_API_KEY) return null;
 const tools=[{type:"function",name:"get_low_stock_products",description:"Get products with five or fewer units in stock.",parameters:{type:"object",properties:{},additionalProperties:false}},{type:"function",name:"get_top_products",description:"Get the top products by revenue.",parameters:{type:"object",properties:{},additionalProperties:false}}];
 const body={model:process.env.OPENAI_MODEL||"gpt-4.1-mini",input:[{role:"system",content:"You are RetailMind AI. Answer using business analytics tools. Never invent numbers."},{role:"user",content:question}],tools};
 let r=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{"Content-Type":"application/json","Authorization":`Bearer ${process.env.OPENAI_API_KEY}`},body:JSON.stringify(body)});
 if(!r.ok) throw new Error(`LLM request failed: ${r.status}`);
 let data=await r.json();
 const calls=(data.output||[]).filter(x=>x.type==="function_call");
 if(calls.length){
   const outputs=[];
   for(const c of calls){
     let result= c.name==="get_low_stock_products" ? await analytics(businessId,"low_stock") : await analytics(businessId,"top_products");
     outputs.push({type:"function_call_output",call_id:c.call_id,output:JSON.stringify(result)});
   }
   r=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{"Content-Type":"application/json","Authorization":`Bearer ${process.env.OPENAI_API_KEY}`},body:JSON.stringify({model:process.env.OPENAI_MODEL||"gpt-4.1-mini",previous_response_id:data.id,input:outputs,tools})});
   if(!r.ok) throw new Error(`LLM follow-up failed: ${r.status}`);
   data=await r.json();
 }
 return data.output_text||null;
}
module.exports={answer};
