const asyncHandler=require("express-async-handler");
const Sale=require("../models/Sale");
const Product=require("../models/Product");
const XLSX=require("xlsx");

function range(days){const to=new Date();const from=new Date();from.setDate(from.getDate()-days);return {from,to};}
async function buildReport(businessId,days){
  const {from,to}=range(days);
  const [sales,products]=await Promise.all([
    Sale.find({business:businessId,date:{$gte:from,$lte:to}}).populate("product","name category"),
    Product.find({business:businessId})
  ]);
  const revenue=sales.reduce((s,x)=>s+x.quantity*x.price-(x.discount||0),0);
  const byProduct=new Map();
  for(const s of sales){const k=s.product?._id?.toString()||"unknown";const p=byProduct.get(k)||{product:s.product?.name||"Unknown",category:s.product?.category||"",units:0,revenue:0};p.units+=s.quantity;p.revenue+=s.quantity*s.price-(s.discount||0);byProduct.set(k,p);}
  return {generatedAt:new Date().toISOString(),periodDays:days,summary:{revenue,transactions:sales.length,products:products.length},products:[...byProduct.values()].sort((a,b)=>b.revenue-a.revenue)};
}
const excel=asyncHandler(async(req,res)=>{
  const days=Math.max(1,Math.min(365,Number(req.query.days)||30));
  const data=await buildReport(req.businessId,days);
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet([data.summary]),"Summary");
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(data.products),"Products");
  const buf=XLSX.write(wb,{type:"buffer",bookType:"xlsx"});
  res.setHeader("Content-Type","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition",`attachment; filename="retailmind-ai-report-${days}d.xlsx"`);
  res.send(buf);
});
function pdfEscape(s){return String(s).replace(/\\/g,"\\\\").replace(/\(/g,"\\(").replace(/\)/g,"\\)");}
function simplePdf(lines){
  const content=["BT","/F1 12 Tf","50 780 Td",...lines.map((x,i)=>`(${pdfEscape(x)}) Tj 0 -18 Td`),"ET"].join("\n");
  const objects=[
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`
  ];
  let pdf="%PDF-1.4\n", offsets=[0];
  objects.forEach((o,i)=>{offsets[i+1]=Buffer.byteLength(pdf);pdf+=`${i+1} 0 obj\n${o}\nendobj\n`;});
  const xref=Buffer.byteLength(pdf);pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;
  for(let i=1;i<=objects.length;i++) pdf+=`${String(offsets[i]).padStart(10,"0")} 00000 n \n`;
  pdf+=`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf);
}
const pdf=asyncHandler(async(req,res)=>{
  const days=Math.max(1,Math.min(365,Number(req.query.days)||30));
  const d=await buildReport(req.businessId,days);
  const lines=["RetailMind AI - Business Report",`Period: last ${days} days`,`Generated: ${d.generatedAt}`,`Revenue: ${d.summary.revenue.toFixed(2)}`,`Transactions: ${d.summary.transactions}`,`Products: ${d.summary.products}`,"","Top Products:"];
  d.products.slice(0,12).forEach((p,i)=>lines.push(`${i+1}. ${p.product} - ${p.units} units - ${p.revenue.toFixed(2)}`));
  const buf=simplePdf(lines);
  res.setHeader("Content-Type","application/pdf");res.setHeader("Content-Disposition",`attachment; filename="retailmind-ai-report-${days}d.pdf"`);res.send(buf);
});
module.exports={excel,pdf,buildReport};
