const asyncHandler = require("express-async-handler");
const mongoose = require("mongoose");
const Business = require("../models/Business");
const Store = require("../models/Store");
const Product = require("../models/Product");
const Review = require("../models/Review");
const { allow: allowRate } = require("../utils/dbRateLimit");

const CHAT_LIMIT = 20; // messages per customer per minute
const WINDOW_MS = 60 * 1000;
const MAX_MESSAGE = 500;
async function loadBusiness(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  return Business.findById(id).select("name location customerChatEnabled");
}

// Only customer-safe fields. Cost, exact stock, supplier and SKU never leave the server.
// Rating shown to customers: average of approved reviews if there are any, otherwise the owner's rating.
const toPublicProduct = (p, stat) => ({
  id: p._id,
  name: p.name,
  category: p.category,
  price: p.price,
  rating: stat ? Math.round(stat.avg * 10) / 10 : p.rating ?? null,
  reviewCount: stat ? stat.count : 0,
  photoUrl: p.photoUrl || null,
  inStock: p.stock > 0,
});

async function loadPublicData(businessId) {
  const [stores, products, statRows] = await Promise.all([
    Store.find({ business: businessId, isActive: true }).select("name location"),
    Product.find({ business: businessId, price: { $gt: 0 } }).sort({ name: 1 }).limit(300).lean(),
    Review.aggregate([
      { $match: { business: businessId, status: "approved" } },
      { $group: { _id: "$product", avg: { $avg: "$rating" }, count: { $sum: 1 } } },
    ]),
  ]);
  const statMap = new Map(statRows.map((r) => [String(r._id), r]));
  return {
    stores: stores.map((s) => ({ id: s._id, name: s.name, location: s.location })),
    products: products.map((p) => toPublicProduct(p, statMap.get(String(p._id)))),
  };
}

// @route GET /api/public/:businessId  (no login needed)
const getStorefront = asyncHandler(async (req, res) => {
  const biz = await loadBusiness(req.params.businessId);
  if (!biz) {
    res.status(404);
    throw new Error("Shop not found.");
  }
  const { stores, products } = await loadPublicData(biz._id);
  res.json({
    business: { id: biz._id, name: biz.name, location: biz.location },
    chatEnabled: biz.customerChatEnabled !== false,
    stores,
    products,
  });
});

function buildSystemPrompt(shopName, stores, products) {
  const storeLines = stores.length
    ? stores.map((s) => `- ${s.name}: ${s.location || "address not added"}`).join("\n")
    : "- No store addresses added yet";
  const productLines = products
    .map((p) => `- ${p.name} | ${p.category} | Rs ${p.price} | rating ${p.rating ?? "none"} | ${p.inStock ? "in stock" : "out of stock"}`)
    .join("\n");

  return [
    `You are the customer assistant for "${shopName}".`,
    "Answer ONLY using the catalog and store list below.",
    "You may share product names, prices, ratings, whether an item is in stock, and store addresses.",
    "Never reveal cost, profit, exact stock counts, sales, supplier details, staff names, or anything not listed.",
    "If the question is not about this shop, politely say you can only help with this shop's products and stores.",
    "Reply in the language the customer uses (English or Hinglish). Keep answers short.",
    "",
    "STORES:",
    storeLines,
    "",
    "CATALOG:",
    productLines || "- No products listed yet",
  ].join("\n");
}

// Rule-based fallback, used when no AI key is configured or the AI call fails.
function basicAnswer(message, stores, products) {
  const m = message.toLowerCase();

  if (/address|location|where|kahan|store|dukan|shop/.test(m)) {
    if (!stores.length) return "Store ka address abhi add nahi hua hai.";
    return "Hamare stores:\n" + stores.map((s) => `- ${s.name}: ${s.location || "address abhi add nahi hua"}`).join("\n");
  }

  let matches = products.filter((p) => m.includes(p.name.toLowerCase()));
  if (!matches.length) {
    matches = products.filter((p) => p.name.toLowerCase().split(/\s+/).some((w) => w.length > 3 && m.includes(w)));
  }
  if (matches.length) {
    return matches
      .slice(0, 5)
      .map((p) => `${p.name}: Rs ${p.price}${p.rating != null ? `, rating ${p.rating}/5` : ""}, ${p.inStock ? "available hai" : "abhi stock mein nahi hai"}`)
      .join("\n");
  }

  return "Main product ke naam, price, rating, availability ya store address ke baare mein bata sakta hoon. Aap kya jaanna chahte hain?";
}

async function askAI(system, message) {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "llama-3.1-8b-instant",
        temperature: 0.2,
        max_tokens: 350,
        messages: [
          { role: "system", content: system },
          { role: "user", content: message },
        ],
      }),
    });
    if (!response.ok) {
      console.error("Groq API returned", response.status);
      return null;
    }
    const data = await response.json();
    return data.choices?.[0]?.message?.content?.trim() || null;
  } catch (err) {
    console.error("Groq API unavailable:", err.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// @route POST /api/public/:businessId/chat   (requires customer login)
const chat = asyncHandler(async (req, res) => {
  const biz = await loadBusiness(req.params.businessId);
  if (!biz) {
    res.status(404);
    throw new Error("Shop not found.");
  }

  if (biz.customerChatEnabled === false) {
    res.status(403);
    throw new Error("Shop assistant abhi band hai.");
  }

  const message = String(req.body.message || "").trim();
  if (!message) {
    res.status(400);
    throw new Error("Message likhein.");
  }
  if (message.length > MAX_MESSAGE) {
    res.status(400);
    throw new Error(`Message ${MAX_MESSAGE} characters se chhota rakhein.`);
  }
  if (!(await allowRate(`chat:${req.customer._id}`, CHAT_LIMIT, WINDOW_MS))) {
    res.status(429);
    throw new Error("Bahut zyada messages. Thodi der baad try karein.");
  }

  const { stores, products } = await loadPublicData(biz._id);
  const system = buildSystemPrompt(biz.name, stores, products);
  const aiReply = await askAI(system, message);

  res.json({
    reply: aiReply || basicAnswer(message, stores, products),
    source: aiReply ? "ai" : "basic",
  });
});

module.exports = { getStorefront, chat };
