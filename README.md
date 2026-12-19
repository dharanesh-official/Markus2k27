# MARKUS 2K27 — Full-Stack Website & Admin Portal

A full-stack React + Vite + TypeScript + Express + MongoDB application for **MARKUS 2K27** (Department of Computer Technology – PG, Kongu Engineering College).

## Requirements
- Node.js 18+
- npm
- MongoDB (local MongoDB Community Server or MongoDB Atlas connection string)

## Environment Setup
1. Copy `.env.example` to `.env` (a default `.env` is already included for local development):
   - Set `MONGODB_URI` to your MongoDB instance (e.g., `mongodb://127.0.0.1:27017/markus_v27` or a MongoDB Atlas URI).
   - Set a strong 32+ character `JWT_SECRET` in production.
   - Set `COOKIE_SECURE=true` when deploying behind HTTPS.
2. Install dependencies:
   ```bash
   npm install
   ```

## Run Locally (Frontend + Backend)
```bash
npm run dev
```
- Frontend Vite dev server: `http://localhost:5173` (proxies `/api` to `http://localhost:5000`)
- Backend Express + MongoDB server: `http://localhost:5000`

## Build & Production Start
```bash
npm run build
npm start
```
In production (`NODE_ENV=production`), the Express server serves both `/api/*` and the built `dist/` frontend.

## Automated Tests
```bash
npm test
```
Runs the Vitest + Supertest + `mongodb-memory-server` security, RBAC, and API test suite.
