# CRUNZO Business Management System

A high-performance, modular restaurant and food shop management web application built with **Django REST Framework (DRF)**, **PostgreSQL**, **React (Vite)**, and **Tailwind CSS**.

---

## 🌟 Executive Summary

CRUNZO is designed for fast-paced counter operations, real-time kitchen tracking, rigorous financial accounting, and cloud synchronization:
- **Lightning-Fast Staff POS:** Visual menu catalog, category filtering, search, quantity controls, cart review, instant checkout, and live order status management.
- **Admin Financial Intelligence:** Real-time Gross Sales, Cost of Goods Sold (COGS), Gross Profit, Operating Expenses, and Net Profit calculations across custom date ranges.
- **Permanent Historical Financial Snapshotting:** Menu price adjustments never distort past order totals or historical profit figures.
- **Google Sheets & Drive Integration:** One-click automated synchronization to Google Cloud spreadsheets with graceful simulation fallback and instant offline CSV exports.
- **100% Mobile & Tablet Responsive:** Optimized for counter touchscreens, mobile devices (320px–430px), tablets, and widescreen desktops.

---

## 🏗️ Architecture & Project Structure

```text
crunzo/
├── backend/                              # Django 5.x REST API Backend
│   ├── crunzo_core/                      # Core configuration
│   │   ├── settings.py                   # Production-ready environment settings
│   │   ├── urls.py                       # Root URL router & /api/health/
│   │   ├── wsgi.py                       # WSGI server entry
│   │   └── asgi.py                       # ASGI server entry
│   ├── apps/
│   │   ├── authentication/               # Custom User, JWT login/refresh, Profile
│   │   │   ├── models.py                 # CustomUser (ADMIN, STAFF roles)
│   │   │   ├── serializers.py
│   │   │   ├── views.py
│   │   │   ├── urls.py
│   │   │   ├── tests.py                  # 8 Unit tests
│   │   │   └── management/commands/      # seed_users command
│   │   ├── business/                     # Core restaurant business domain
│   │   │   ├── models.py                 # MenuItem, Order, OrderItem, Expense
│   │   │   ├── serializers.py
│   │   │   ├── views.py                  # POS, Order queue, Expenses, Reports
│   │   │   ├── permissions.py            # IsAdminRole, IsStaffOrAdmin
│   │   │   ├── urls.py
│   │   │   ├── tests.py                  # 9 Unit tests
│   │   │   └── management/commands/      # seed_sample_data command
│   │   └── integrations/                 # Cloud & Spreadsheet integration
│   │       ├── models.py                 # SyncLog audit model
│   │       ├── services.py               # GoogleSheetsService (Live & Simulated)
│   │       ├── serializers.py
│   │       ├── views.py                  # Google Sheets sync & CSV stream views
│   │       ├── urls.py
│   │       └── tests.py                  # 6 Unit tests
│   ├── requirements.txt                  # Python dependencies
│   ├── .env.example                      # Template for backend configuration
│   └── manage.py
├── frontend/                             # React 19 + Vite Frontend SPA
│   ├── src/
│   │   ├── components/                   # Modal dialogs & route guards
│   │   │   ├── ProtectedRoute.jsx        # Authentication route guard
│   │   │   ├── RoleRoute.jsx             # Role-based authorization guard
│   │   │   ├── MenuModal.jsx             # Create/Edit menu item modal
│   │   │   └── ExpenseModal.jsx          # Record operating expense modal
│   │   ├── context/
│   │   │   └── AuthContext.jsx           # Central JWT auth state & auto-refresh
│   │   ├── pages/
│   │   │   ├── Login.jsx                 # Responsive authentication screen
│   │   │   ├── StaffPos.jsx              # Counter POS & live order queue
│   │   │   └── AdminDashboard.jsx        # P&L, Menu, Expenses, Orders & Cloud Sync
│   │   ├── services/
│   │   │   └── api.js                    # Axios client with JWT refresh interceptors
│   │   ├── App.jsx                       # Router setup & system health page
│   │   ├── index.css                     # Tailwind CSS styling & custom scrollbars
│   │   └── main.jsx
│   ├── package.json                      # Node.js dependencies
│   ├── vite.config.js                    # Vite bundler configuration
│   └── .env.example                      # Frontend environment template
├── docker-compose.yml                    # PostgreSQL 16 Alpine container
├── .gitignore
└── README.md
```

---

## 🚀 Quickstart & Local Setup

### Prerequisites
- **Python:** 3.10 or higher
- **Node.js:** 18 or higher (with npm)
- **Docker & Docker Compose:** For running PostgreSQL container

### 1. Database Setup (Docker)
Start the PostgreSQL container:
```bash
docker compose up -d
```
Verify container health:
```bash
docker ps
# Status should be: Up (healthy) on port 5432
```

### 2. Backend Setup
Navigate into the backend directory:
```bash
cd backend
```
Create and activate a virtual environment:
```bash
# Windows
python -m venv venv
.\venv\Scripts\activate

# Linux / macOS
python3 -m venv venv
source venv/bin/activate
```
Install Python dependencies:
```bash
pip install -r requirements.txt
```
Configure environment variables:
```bash
cp .env.example .env
```
Apply database migrations:
```bash
python manage.py migrate
```
Seed demo users and initial restaurant menu items:
```bash
python manage.py seed_users
python manage.py seed_sample_data
```
Run backend tests to verify integrity:
```bash
python manage.py test apps.authentication.tests apps.business.tests apps.integrations.tests
```
Start the Django development server:
```bash
python manage.py runserver 127.0.0.1:8000
```

### 3. Frontend Setup
In a new terminal, navigate into the frontend directory:
```bash
cd frontend
```
Install npm dependencies:
```bash
npm install
```
Configure environment variables:
```bash
cp .env.example .env
```
Run frontend development server:
```bash
npm run dev
```
Open your browser and navigate to:
**`http://localhost:5173`**

---

## 🔑 Default Credentials & Role Matrix

The database seed commands create two ready-to-use user accounts:

| Role | Email | Password | Permissions & Views |
| :--- | :--- | :--- | :--- |
| **ADMIN** | `admin@crunzo.com` | `Admin@12345` | Full access: Sales & P&L Reports, Menu Management, Expense Ledger, Order Queue, Google Sheets Cloud Sync, CSV Exports |
| **STAFF** | `staff@crunzo.com` | `Staff@12345` | POS Counter screen: Browse menu, search & filter categories, build cart, apply notes/discounts, submit orders, view live order statuses |

---

## 📡 REST API Reference

### Health & Diagnostics
- `GET /api/health/` — Public endpoint verifying API availability, database engine, and phase status.

### Authentication (`/api/auth/`)
- `POST /api/auth/login/` — Authenticate email and password; returns JWT `access` and `refresh` tokens + user profile.
- `POST /api/auth/token/refresh/` — Exchange refresh token for a new access token.
- `GET /api/auth/profile/` — Fetch authenticated user profile and permissions (Requires Bearer token).

### Business Domain (`/api/`)
- `GET /api/menu-items/` — List active menu items for POS catalog (Staff & Admin).
- `POST /api/menu-items/` — Create new menu item with selling price and COGS (Admin only).
- `GET/PUT/PATCH/DELETE /api/menu-items/<id>/` — Retrieve, update or delete menu item (Admin only; protected against deletion of items with historical orders).
- `GET /api/orders/` — List orders with filtering by status and date (Staff & Admin).
- `POST /api/orders/` — Place counter order; snapshots prices and calculates totals server-side (Staff & Admin).
- `PATCH /api/orders/<id>/status/` — Update order status: `PENDING` ➔ `DELIVERED` or `CANCELLED` (Staff & Admin).
- `GET /api/expenses/` — List operational expenses with category and date filtering (Admin only).
- `POST /api/expenses/` — Record operational expense (Admin only).
- `DELETE /api/expenses/<id>/` — Delete expense entry (Admin only).
- `GET /api/reports/daily/?date=YYYY-MM-DD` — Detailed daily P&L breakdown and order breakdown (Admin only).
- `GET /api/reports/summary/?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD` — Comprehensive date-range P&L metrics (Gross Sales, COGS, Gross Profit, Total Expenses, Net Profit, Order Volume) with timeline array (Admin only).

### Cloud & Google Sheets Integration (`/api/integrations/`)
- `GET /api/integrations/sheets/status/` — Connection status, active provider, and recent audit sync logs (Admin only).
- `POST /api/integrations/sheets/test-connection/` — Non-destructive diagnostic ping verifying cloud integration (Admin only).
- `POST /api/integrations/sheets/sync/sales/` — Sync Daily Sales & P&L to Google Sheets (Admin only).
- `POST /api/integrations/sheets/sync/expenses/` — Sync Expense Ledger to Google Sheets (Admin only).
- `POST /api/integrations/sheets/sync/menu/` — Sync Menu Catalog to Google Sheets (Admin only).
- `POST /api/integrations/sheets/sync/all/` — Trigger complete multi-sheet synchronization (Admin only).
- `GET /api/integrations/export/csv/?type=(sales|expenses|menu)&start_date=&end_date=` — Direct on-demand streaming CSV downloads (Admin).
- `GET /api/integrations/export/excel/?type=(sales|expenses|menu)&start_date=&end_date=` — Direct on-demand professional Excel (.xlsx) downloads with multi-sheet formatting, currency symbols, and dynamic formulas (Admin).

---

## 📊 Financial Accounting Methodology

The financial calculations in CRUNZO follow standard restaurant accounting principles:

$$\text{Gross Sales} = \sum_{\text{Order } \in \text{ DELIVERED}} \text{Order Total Amount}$$

$$\text{Cost of Goods Sold (COGS)} = \sum_{\text{Order } \in \text{ DELIVERED}} \sum_{\text{Item} \in \text{ Order}} (\text{Quantity} \times \text{Historical Unit Cost})$$

$$\text{Gross Profit} = \text{Gross Sales} - \text{COGS}$$

$$\text{Total Expenses} = \sum_{\text{Expense} \in \text{ Range}} \text{Expense Amount}$$

$$\text{Net Profit} = \text{Gross Profit} - \text{Total Expenses}$$

> [!IMPORTANT]
> - Orders in `PENDING` or `CANCELLED` status are strictly excluded from financial calculations to avoid revenue distortion.
> - Line items capture a permanent historical snapshot of unit prices at checkout. Future menu price updates never alter past accounting records.

---

## ☁️ Google Cloud & Sheets Setup

CRUNZO supports two live cloud sync providers with graceful fallback to simulation mode:

```text
Provider Precedence:
1. Google Service Account (if configured)
2. Google Apps Script Web App (if configured)
3. Offline Simulation Mode (default fallback)
```

### Option A: Google Cloud Service Account
1. Create a Google Cloud Project in [Google Cloud Console](https://console.cloud.google.com/).
2. Enable the **Google Sheets API** and **Google Drive API**.
3. Create a **Service Account**, generate a JSON key, and download it.
4. Create a Google Sheet and share it with the service account email (`client_email`) with **Editor** permissions.
5. In `backend/.env`, set:
   ```env
   GOOGLE_SERVICE_ACCOUNT_FILE=path/to/service_account.json
   GOOGLE_SHEET_ID=your_google_spreadsheet_id_here
   ```

### Option B: Google Apps Script Web App (Free Alternative — No GCP Required)
1. Open your target Google Spreadsheet in your personal or business Google account.
2. Go to **Extensions ➔ Apps Script**.
3. In **Project Settings** (gear icon) ➔ **Script Properties**, add:
   - **Property:** `CRUNZO_SYNC_SECRET`
   - **Value:** `<your-chosen-secret-token>`
4. Replace the code in `Code.gs` with the snippet below:
   ```javascript
   function doPost(e) {
     var lock = LockService.getScriptLock();
     var hasLock = false;

     try {
       hasLock = lock.tryLock(30000);
       if (!hasLock) {
         return responseJson({ status: "error", message: "Spreadsheet is busy. Lock unavailable." });
       }

       if (!e || !e.postData || !e.postData.contents) {
         return responseJson({ status: "error", message: "Empty request body received." });
       }

       var data;
       try {
         data = JSON.parse(e.postData.contents);
       } catch (parseErr) {
         return responseJson({ status: "error", message: "Invalid JSON format: " + parseErr.toString() });
       }

       var expectedSecret = PropertiesService.getScriptProperties().getProperty("CRUNZO_SYNC_SECRET");
       if (!expectedSecret) {
         return responseJson({ status: "error", message: "Configuration error: CRUNZO_SYNC_SECRET not set in Script Properties." });
       }

       if (!data.secret || data.secret !== expectedSecret) {
         return responseJson({ status: "error", message: "Unauthorized: Invalid secret token." });
       }

       var ss = SpreadsheetApp.getActiveSpreadsheet();
       var spreadsheetTitle = ss.getName();

       // Non-destructive ping diagnostic
       if (data.action === "ping") {
         return responseJson({ status: "success", action: "ping", message: "pong", spreadsheet_title: spreadsheetTitle });
       }

       if (data.action !== "sync") {
         return responseJson({ status: "error", message: "Unknown action: " + data.action });
       }

       if (!data.worksheet_title || !Array.isArray(data.headers) || !Array.isArray(data.rows)) {
         return responseJson({ status: "error", message: "Missing required fields: worksheet_title, headers, rows." });
       }

       var sheet = ss.getSheetByName(data.worksheet_title);
       if (!sheet) {
         sheet = ss.insertSheet(data.worksheet_title);
       } else {
         sheet.clearContents();
       }

       var fullGrid = [data.headers].concat(data.rows);
       if (fullGrid.length > 0 && fullGrid[0].length > 0) {
         sheet.getRange(1, 1, fullGrid.length, fullGrid[0].length).setValues(fullGrid);
         sheet.autoResizeColumns(1, fullGrid[0].length);
       }

       return responseJson({
         status: "success",
         action: "sync",
         worksheet: data.worksheet_title,
         rows_written: data.rows.length,
         spreadsheet_title: spreadsheetTitle
       });

     } catch (err) {
       return responseJson({ status: "error", message: err.toString() });
     } finally {
       if (hasLock) {
         lock.releaseLock();
       }
     }
   }

   function responseJson(obj) {
     return ContentService.createTextOutput(JSON.stringify(obj))
       .setMimeType(ContentService.MimeType.JSON);
   }
   ```
5. Click **Deploy ➔ Manage Deployments ➔ Edit (Pencil) ➔ Version: "New Version"**.
   - **Execute as:** `Me (<your_email>)`
   - **Who has access:** `Anyone`
6. Click **Deploy**, copy the Web App URL, and add to `backend/.env`:
   ```env
   GOOGLE_APPS_SCRIPT_URL=https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec
   GOOGLE_APPS_SCRIPT_SECRET=<your-chosen-secret-token>
   ```

### Simulation / Fallback Mode
When neither Google Service Account nor Apps Script credentials are configured, CRUNZO operates in **Simulation Mode**:
- No crashes, network blocks, or external dependencies.
- Sync operations are safely simulated and logged to the database with `status="SIMULATED"`.
- Instant direct CSV and Excel downloads remain 100% operational.

---

## 🔒 Security & Deployment Readiness

- **CORS Restricted:** Preconfigured to whitelist only authorized frontend origins.
- **JWT Protection:** Short-lived access tokens with secure sliding-refresh mechanism.
- **SQL Injection & XSS Protection:** Django ORM parameterized queries and React automatic HTML entity escaping.
- **Production Flags:** When `DEBUG=False`, automatic activation of:
  - `SECURE_BROWSER_XSS_FILTER = True`
  - `SECURE_CONTENT_TYPE_NOSNIFF = True`
  - `SESSION_COOKIE_SECURE = True`
  - `CSRF_COOKIE_SECURE = True`
  - `X_FRAME_OPTIONS = 'DENY'`

---

## 🧪 Automated Test Suite

Run the full automated test suite covering all apps:
```bash
python backend/manage.py test apps.authentication.tests apps.business.tests apps.integrations.tests
```

**Results:**
```text
Ran 23 tests in 36.98s
OK (23 passed, 0 failures, 0 errors)
```

Build frontend production bundle:
```bash
npm --prefix frontend run build
```

**Results:**
```text
✓ 2196 modules transformed.
dist/index.html                   0.45 kB
dist/assets/index-DuZ8fm2T.css   37.80 kB
dist/assets/index-Bosx9UaO.js   417.93 kB
✓ built in 2.06s (0 errors, 0 warnings)
```

---

## 📄 License
CRUNZO Business Management System &copy; 2026. All rights reserved.
