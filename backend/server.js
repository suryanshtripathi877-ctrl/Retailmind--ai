require("dotenv").config();

// The JWT secret signs every login. Short or missing secrets are unsafe.
const jwtSecret = process.env.JWT_SECRET || "";
if (jwtSecret.length < 32) {
  const msg = "JWT_SECRET must be at least 32 random characters. Set it in backend/.env.";
  if (process.env.NODE_ENV === "production") {
    console.error(msg);
    process.exit(1);
  }
  console.warn("WARNING: " + msg);
}
const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const connectDB = require("./config/db");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const authRoutes = require("./routes/auth");
const businessRoutes = require("./routes/business");
const productRoutes = require("./routes/products");
const saleRoutes = require("./routes/sales");
const inventoryRoutes = require("./routes/inventory");
const importRoutes = require("./routes/import");
const dashboardRoutes = require("./routes/dashboard");
const aiRoutes = require("./routes/ai");
const storeRoutes = require("./routes/stores");
const forecastingRoutes = require("./routes/forecasting");
const reportRoutes = require("./routes/reports");
const alertRoutes = require("./routes/alerts");
const barcodeRoutes = require("./routes/barcode");
const webhookRoutes = require("./routes/webhooks");
const integrationRoutes = require("./routes/integrations");
const customerRoutes = require("./routes/customer");
const publicRoutes = require("./routes/public");
const reviewRoutes = require("./routes/reviews");
const orderRoutes = require("./routes/orders");
const reorderRoutes = require("./routes/reorder");
const backupRoutes = require("./routes/backup");
const liveBus = require("./utils/liveBus");

connectDB();

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", process.env.NODE_ENV === "production" ? 1 : false);
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  });
  next();
});

const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173").split(",");
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json());
app.use("/uploads", require("express").static(require("path").join(__dirname, "uploads")));
// Skip logging the stream route: its URL carries the auth token.
app.use(
  morgan(process.env.NODE_ENV === "production" ? "combined" : "dev", {
    skip: (req) => req.path === "/api/dashboard/stream",
  })
);

// Live updates: after any successful write scoped to a business, notify that
// business's live dashboard subscribers so they refresh immediately.
app.use((req, res, next) => {
  if (req.method !== "GET") {
    res.on("finish", () => {
      if (res.statusCode < 400 && req.businessId) liveBus.publish(req.businessId);
    });
  }
  next();
});

app.get("/api/health", (req, res) => res.json({ status: "ok", service: "retailmind-ai-backend" }));

app.use("/api/auth", authRoutes);
app.use("/api/business", businessRoutes);
app.use("/api/products", productRoutes);
app.use("/api/sales", saleRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/import", importRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/stores", storeRoutes);
app.use("/api/forecasting", forecastingRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/alerts", alertRoutes);
app.use("/api/barcode", barcodeRoutes);
app.use("/api/webhooks", webhookRoutes);
app.use("/api/integrations", integrationRoutes);
app.use("/api/customer", customerRoutes);
app.use("/api/public", publicRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/reorder", reorderRoutes);
app.use("/api/backup", backupRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`RetailMind AI backend running on port ${PORT}`));
