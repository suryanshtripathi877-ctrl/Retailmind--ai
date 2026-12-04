const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const Sale = require("../models/Sale");

// All day boundaries are UTC, the same as $dateToString in MongoDB, so every
// sale lands in exactly one day and today's sales are included.
const DAY_MS = 24 * 60 * 60 * 1000;

async function seriesForProduct(businessId, productId, lookbackDays = 120) {
  const endKey = new Date().toISOString().slice(0, 10);
  const startKey = new Date(Date.now() - (lookbackDays - 1) * DAY_MS).toISOString().slice(0, 10);
  const from = new Date(`${startKey}T00:00:00.000Z`);
  const to = new Date(`${endKey}T23:59:59.999Z`);

  const rows = await Sale.aggregate([
    {$match:{business:businessId,date:{$gte:from,$lte:to},product:productId}},
    {$group:{_id:{$dateToString:{format:"%Y-%m-%d",date:"$date"}},qty:{$sum:"$quantity"}}}
  ]);
  const map=new Map(rows.map(r=>[r._id,r.qty]));
  const history=[];
  for(let t=from.getTime(); t<=to.getTime(); t+=DAY_MS){
    const key=new Date(t).toISOString().slice(0,10);
    history.push({date:key,qty:map.get(key)||0});
  }
  return history;
}

function runPython(payload) {
  return new Promise((resolve,reject)=>{
    const tmp=path.join(os.tmpdir(),`retailmind-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
    fs.writeFileSync(tmp,JSON.stringify(payload),"utf8");
    const script=path.join(__dirname,"..","ml_engine","forecast.py");
    const py=process.env.PYTHON_BIN || (process.platform==="win32" ? "python" : "python3");
    const child=spawn(py,[script,"--input",tmp],{windowsHide:true});
    let out="",err="";
    child.stdout.on("data",d=>out+=d); child.stderr.on("data",d=>err+=d);
    child.on("close",code=>{
      try{fs.unlinkSync(tmp)}catch{}
      if(code!==0) return reject(new Error(err||"ML engine failed"));
      try{resolve(JSON.parse(out))}catch(e){reject(new Error("Invalid ML engine response"))}
    });
    child.on("error",e=>{try{fs.unlinkSync(tmp)}catch{};reject(e)});
  });
}

async function forecastProduct(businessId, product, horizon=30) {
  const history=await seriesForProduct(businessId, product._id, 120);
  let result;
  if(process.env.ML_ENGINE_ENABLED==="true"){
    try { result=await runPython({history,horizon}); } catch(e) { result=null; }
  }
  if(!result) {
    const vals=history.map(x=>x.qty), last7=vals.slice(-7), last30=vals.slice(-30);
    const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
    const r7=avg(last7), r30=avg(last30)||r7, trend=r30?r7/r30:1, rate=Math.max(0,(.6*r7+.4*r30)*Math.min(1.8,Math.max(.5,trend)));
    result={method:"statistical-baseline",dailyRate:rate,forecast:Array(horizon).fill(rate),confidence:.25};
  }
  const next7=Math.round(result.forecast.slice(0,7).reduce((a,b)=>a+b,0));
  const next30=Math.round(result.forecast.reduce((a,b)=>a+b,0));
  return {productId:product._id,product:product.name,category:product.category,currentStock:product.stock,
    method:result.method,tomorrow:Math.round(result.forecast[0]||0),next7Days:next7,next30Days:next30,
    dailyRate:Number(result.dailyRate.toFixed(2)),confidence:result.confidence};
}
module.exports={forecastProduct,seriesForProduct};
