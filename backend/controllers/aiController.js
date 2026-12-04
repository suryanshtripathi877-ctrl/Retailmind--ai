const asyncHandler = require("express-async-handler");
const engine = require("../utils/aiEngine");
const copilot = require("../utils/copilotEngine");
const Product = require("../models/Product");

// Phases 6-11, now implemented with a transparent statistical/heuristic
// engine (see utils/aiEngine.js and utils/copilotEngine.js) computed live
// from real Sale/Product data. Not a trained ML model - moving averages,
// z-scores, and rule-based decomposition - but real, honest, and grounded
// in this business's actual data rather than fabricated numbers.

// GET /api/ai/forecast            -> forecast for every product
// GET /api/ai/forecast?product=id -> forecast for one product
const forecast = asyncHandler(async (req, res) => {
  const { product } = req.query;

  if (product) {
    const productDoc = await Product.findOne({ _id: product, business: req.businessId });
    if (!productDoc) {
      res.status(404);
      throw new Error("Product not found.");
    }
    const result = await engine.forecastProduct(req.businessId, productDoc);
    return res.json({ implemented: true, method: "weighted moving average (7d/30d blend) with trend adjustment", product: result });
  }

  const results = await engine.forecastAllProducts(req.businessId);
  res.json({
    implemented: true,
    method: "weighted moving average (7d/30d blend) with trend adjustment",
    products: results.sort((a, b) => b.next7Days - a.next7Days),
  });
});

// GET /api/ai/inventory-intelligence
const inventoryIntelligence = asyncHandler(async (req, res) => {
  const forecasts = await engine.forecastAllProducts(req.businessId);
  const signals = forecasts.map(engine.inventorySignal);

  const stockoutRisks = signals
    .filter((s) => s.stockoutProbability > 0.3)
    .sort((a, b) => b.stockoutProbability - a.stockoutProbability);

  const slowMoving = signals.filter((s) => s.isSlowMoving).sort((a, b) => a.next30Days - b.next30Days);

  res.json({ implemented: true, stockoutRisks, slowMoving, productsAnalyzed: signals.length });
});

// GET /api/ai/anomalies?days=30
const anomalies = asyncHandler(async (req, res) => {
  const days = Number(req.query.days) || 30;
  const result = await engine.detectAnomalies(req.businessId, days);
  res.json({ implemented: true, days, ...result });
});

// GET /api/ai/diagnosis?days=30
const diagnosis = asyncHandler(async (req, res) => {
  const days = Number(req.query.days) || 30;
  const result = await engine.diagnose(req.businessId, days);
  res.json({ implemented: true, ...result });
});

// GET /api/ai/growth-advisor
const growthAdvisor = asyncHandler(async (req, res) => {
  const recommendations = await engine.growthRecommendations(req.businessId);
  res.json({ implemented: true, recommendations });
});

// POST /api/ai/copilot  { question }
const copilotHandler = asyncHandler(async (req, res) => {
  const { question } = req.body;
  if (!question || !question.trim()) {
    res.status(400);
    throw new Error("A question is required.");
  }
  let reply = null;
  let method = "rule-based";
  if (process.env.OPENAI_API_KEY) {
    try { reply = await llmCopilot.answer(req.businessId, question); method = reply ? "llm-function-calling" : "rule-based"; }
    catch (err) { console.error("LLM copilot unavailable, using rule-based copilot:", err.message); reply = null; }
  }
  if (!reply) reply = await copilot.answerQuestion(req.businessId, question);
  res.json({ implemented: true, method, reply });
});

// POST /api/ai/simulate  { product, newPrice }
const simulate = asyncHandler(async (req, res) => {
  const { product, newPrice } = req.body;
  if (!product || newPrice === undefined || newPrice === "") {
    res.status(400);
    throw new Error("A product and new price are required.");
  }
  const result = await copilot.simulatePriceChange(req.businessId, product, Number(newPrice));
  if (!result.found) {
    res.status(404);
    throw new Error(result.message);
  }
  res.json({ implemented: true, ...result });
});

module.exports = { forecast, inventoryIntelligence, anomalies, diagnosis, growthAdvisor, copilot: copilotHandler, simulate };
