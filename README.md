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