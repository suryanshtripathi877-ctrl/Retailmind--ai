# RetailMind AI

A retail management system for shops. The owner runs the business from a live dashboard, and customers shop online from the same platform.

## Features

**Owner dashboard**
- Live revenue, orders, profit, and inventory value (updates automatically when data changes)
- Products with photos, ratings, and stock
- Sales entry, and bulk import from CSV or Excel with automatic column mapping
- Low-stock alerts, reorder suggestions, and sales export to CSV
- Customer orders: new, packed, delivered, or cancelled. Stock and sales update automatically
- Customer review moderation (approve or reject)
- Stores, team members with roles (owner, manager, staff), and password change
- Backup download (JSON)

**Customer shop**
- Public product catalogue with prices, ratings, and stock status
- Cart, checkout (cash on delivery), and order history with cancellation
- Product reviews (approved by the owner before they appear)
- Shop assistant chatbot (rule-based by default, AI answers when a Groq API key is set)

**Integrations**
- Sales webhook for external systems (POS, scripts), authenticated with per-business API keys
- Keys are stored as hashes, and can be revoked

**Security**
- Passwords hashed with bcrypt
- JWT authentication, with separate tokens for owners and customers
- Login and chatbot rate limits, stored in the database
- Role-based access control
- File-type checks by content for photo uploads

## Tech stack

- **Frontend:** React, Vite, React Router, Axios
- **Backend:** Node.js, Express, Mongoose
- **Database:** MongoDB
- **Other:** Server-Sent Events for live updates, Multer for uploads, bcryptjs, jsonwebtoken
## Project structure

retailmind-ai/
├── backend/ Express API, models, controllers, scripts
└── frontend/ React app (owner dashboard and customer shop)

### Prerequisites
- Node.js 18 or newer
- MongoDB (local, or MongoDB Atlas)

### 1. Backend

```bash
cd backend
cp .env.example .env
```

Edit `.env` and set:
- `MONGO_URI`: your MongoDB connection string
- `JWT_SECRET`: a random string of at least 32 characters
- `CLIENT_ORIGIN`: the frontend address (default `http://localhost:5173`)
- `GROQ_API_KEY` (optional): enables AI answers in the shop assistant

Then install, load demo data, and start:

```bash
npm install
npm run seed
npm run dev
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

### Demo login

After seeding:
- Owner: `demo@retailmind.ai` / `demo12345`
- Customer shop: create an account from the shop login page

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `MONGO_URI` | Yes | Database connection |
| `JWT_SECRET` | Yes | Signs login tokens (32+ characters) |
| `CLIENT_ORIGIN` | Yes | Allowed frontend address for CORS |
| `GROQ_API_KEY` | No | AI answers for the shop assistant |
| `GROQ_MODEL` | No | Groq model name |
| `NODE_ENV` | No | Set to `production` to enforce the JWT check |

## Status

This is a working project built for learning and demonstration. It runs locally. Deployment, online payments, and email or WhatsApp notifications are not included yet.
