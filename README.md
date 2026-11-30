# 🎱 The House Of Pool (HOP) — Venue Billing & Management System

A high-performance, real-time gaming venue and pool hall management system built with **React**, **Vite**, **Firebase (Auth & Firestore)**, **Ant Design 5**, and **Tailwind CSS**.

---

## 🚀 Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Setup
The environment variables are stored in `.env`:
```env
REACT_APP_FIREBASE_API_KEY=AIzaSyBcoY1-Tc-GONPu7roJDWHQRs_KsVJqyzY
REACT_APP_FIREBASE_AUTH_DOMAIN=thehouseofpool-762c6.firebaseapp.com
REACT_APP_FIREBASE_PROJECT_ID=thehouseofpool-762c6
REACT_APP_FIREBASE_STORAGE_BUCKET=thehouseofpool-762c6.firebasestorage.app
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=27194879954
REACT_APP_FIREBASE_APP_ID=1:27194879954:web:32b89c1ffd6fd76976a20b
REACT_APP_FIREBASE_APP_MEASUREMENT_ID=G-NQB0WKP9N8
```

### 3. Start Development Server
```bash
npm start
# or
npm run dev
```

### 4. Build for Production
```bash
npm run build
npm run preview
```

---

## 🧭 Routes & Core Features

| Route | View | Description |
|---|---|---|
| `/` | **Pool Billing System** | Visual grid for 15 Snooker Tables, 8 PS5 controllers, 2 Table Tennis, 1 Turf (Old House), and 9 Tables across 2 floors (New House). Real-time timers, food ordering, and dues tracking. |
| `/reports` | **Sales & Revenue** | Daily & custom date range analytics, summary revenue cards, game category totals, ordered snack breakdown, customer dues ledger, and payment receipts. |
| `/inventory` | **Inventory Management** | Stock tracking with color-coded status badges, opening stock, daily sold count, unit pricing, restock, and auto-deductions. |
| `/queue` | **Waiting Queue** | Waiting list management, customer game preferences, snack ordering while waiting, and 1-click table appointment. |
| `/expenses` | **Expenses Tracker** | Operational expenses and venue costs tracking per location. |

---

## 🛡️ Role-Based Access Control (RBAC)

- **Admin** (`hop@gmail.com` or `role: "admin"`): Full access across both venue locations, reports, inventory, and records.
- **Restricted** (`oldhop@gmail.com`, `newhop@gmail.com`, or `role: "restricted"`): Pre-assigned to location. Protected actions (switching location, navigating to Inventory/Reports, editing/deleting closed tables, editing customer dues) prompt for the **Admin Password**.
- **Network Resiliency**: Integrated browser offline detection with full-screen network status banner.

