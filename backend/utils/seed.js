// Populates a demo business with products and ~60 days of sales so the
// Phase 5 dashboard has something to show immediately. Run with `npm run seed`
// after setting up your .env (needs MONGO_URI pointing at a running mongod).
require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const connectDB = require("../config/db");
const User = require("../models/User");
const Business = require("../models/Business");
const Membership = require("../models/Membership");
const Product = require("../models/Product");
const Sale = require("../models/Sale");

const DEMO_EMAIL = "demo@retailmind.ai";
const DEMO_PASSWORD = "demo12345";

const PRODUCTS = [
  { name: "Milk 1L", category: "Dairy", price: 60, cost: 45, stock: 120 },
  { name: "Whole Wheat Bread", category: "Bakery", price: 45, cost: 30, stock: 80 },
  { name: "Basmati Rice 5kg", category: "Grocery", price: 520, cost: 410, stock: 40 },
  { name: "Cola 1.5L", category: "Beverages", price: 90, cost: 65, stock: 15 },
  { name: "Orange Juice 1L", category: "Beverages", price: 110, cost: 80, stock: 8 },
  { name: "Potato Chips", category: "Snacks", price: 30, cost: 18, stock: 200 },
  { name: "Toothpaste 150g", category: "Personal Care", price: 85, cost: 55, stock: 60 },
  { name: "Dish Soap 500ml", category: "Household", price: 65, cost: 40, stock: 70 },
  { name: "Eggs (Tray of 12)", category: "Dairy", price: 95, cost: 70, stock: 55 },
  { name: "Instant Noodles Pack", category: "Snacks", price: 15, cost: 9, stock: 300 },
];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function seed() {
  await connectDB();

  let user = await User.findOne({ email: DEMO_EMAIL });
  if (!user) {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
    user = await User.create({ name: "Demo Owner", email: DEMO_EMAIL, passwordHash });
    console.log(`Created demo user: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  } else {
    console.log("Demo user already exists, reusing it.");
  }

  let business = await Business.findOne({ owner: user._id, name: "Demo Supermarket" });
  if (!business) {
    business = await Business.create({
      name: "Demo Supermarket",
      type: "Supermarket",
      location: "Bhopal, India",
      numberOfStores: 2,
      currency: "INR",
      owner: user._id,
      setupComplete: true,
    });
    await Membership.create({ business: business._id, user: user._id, role: "owner" });
    console.log(`Created demo business: ${business.name}`);
  } else {
    console.log("Demo business already exists, reusing it.");
  }

  const existingProducts = await Product.find({ business: business._id });
  let products = existingProducts;
  if (existingProducts.length === 0) {
    products = await Product.insertMany(
      PRODUCTS.map((p) => ({ ...p, business: business._id }))
    );
    console.log(`Inserted ${products.length} demo products.`);
  } else {
    console.log(`Reusing ${existingProducts.length} existing demo products.`);
  }

  const existingSales = await Sale.countDocuments({ business: business._id });
  if (existingSales === 0) {
    const salesToInsert = [];
    const today = new Date();
    for (let d = 60; d >= 0; d--) {
      const date = new Date(today);
      date.setDate(date.getDate() - d);
      const ordersToday = randInt(8, 25);
      for (let i = 0; i < ordersToday; i++) {
        const product = products[randInt(0, products.length - 1)];
        const isAnomalousSale = Math.random() < 0.01; // rare unusually large transaction
        const isSteepDiscount = Math.random() < 0.05; // occasional deep discount
        salesToInsert.push({
          business: business._id,
          product: product._id,
          quantity: isAnomalousSale ? randInt(30, 60) : randInt(1, 6),
          price: product.price,
          discount: isSteepDiscount ? Math.round(product.price * randInt(30, 50)) / 100 : Math.random() < 0.15 ? randInt(5, 30) : 0,
          date,
        });
      }
    }
    await Sale.insertMany(salesToInsert);
    console.log(`Inserted ${salesToInsert.length} demo sales across 61 days (with a few anomalies for testing Phase 8).`);

    // Drive a couple of products to low/zero stock so Phases 6-10 have
    // stockout risk and reorder signals to surface, not just healthy data.
    const beverages = products.filter((p) => p.category === "Beverages");
    for (const p of beverages) {
      await Product.findByIdAndUpdate(p._id, { stock: randInt(0, 4) });
    }
    console.log(`Set ${beverages.length} beverage product(s) to low/zero stock so stockout signals have something to find.`);
  } else {
    console.log(`Reusing ${existingSales} existing demo sales.`);
  }

  console.log("\nDemo login:");
  console.log(`  email:    ${DEMO_EMAIL}`);
  console.log(`  password: ${DEMO_PASSWORD}`);
  console.log("Seed complete.");
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
