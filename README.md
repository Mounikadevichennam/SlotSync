# SlotSync

**Smart QR Entry & Pass System** — a full-stack web application for managing fixed daily entry time slots, individual QR passes, live camera scanning, and audit logging.

---

## Architecture & Tech Stack

- **Backend (`backend/`):** Python, FastAPI, PostgreSQL, SQLAlchemy 2.0, Alembic, Pydantic v2, JWT (`python-jose`), `bcrypt` (`passlib`), `qrcode[pil]`, `tzdata`
- **Frontend (`frontend/`):** React 18, Vite, Tailwind CSS, React Router, Axios, `lucide-react`, `html5-qrcode`

```text
SlotSync/
├── backend/
│   ├── alembic/             # Database migrations (0001_initial_schema, 0002_replace_year_with_slot)
│   ├── app/
│   │   ├── api/routes/      # auth, slots, students, qr_passes, entries, admin, health
│   │   ├── core/            # config (URL normalization), security (JWT/bcrypt), exceptions
│   │   ├── database/        # SQLAlchemy Base, lazy engine & session factory
│   │   ├── models/          # User, Student, QRPass, EntryLog
│   │   ├── schemas/         # Pydantic v2 request/response models
│   │   ├── services/        # Business logic & atomic scan verification
│   │   └── utils/           # slots (Asia/Kolkata), qr, files, validators, create_admin CLI
│   ├── tests/               # pytest suite (32 tests)
│   ├── .env.example
│   ├── alembic.ini
│   └── requirements.txt
└── frontend/
    ├── public/              # favicon.svg, robots.txt, sitemap.xml
    ├── src/
    │   ├── assets/          # SlotSync logo
    │   ├── components/      # QrCameraScanner, ProtectedRoute, Alert, Modal, etc.
    │   ├── context/         # AuthContext (getDashboardPath, getLoginPath)
    │   ├── hooks/           # useAuth, usePageMeta
    │   ├── layouts/         # PublicLayout, DashboardLayout
    │   ├── pages/           # Login, Register, Student, Scanner, Admin, Privacy, Terms, Unauthorized, NotFound
    │   └── services/        # Centralized Axios client & API service modules
    ├── .env.example
    ├── index.html
    ├── package.json
    └── vite.config.js       # Serves on http://localhost:3000 in dev mode
```

---

## Routes & Access Control

Each role has its own dedicated login URL (no shared role switcher tabs):

| Route | Access | Behavior |
| --- | --- | --- |
| `/` and `/login` | Public | **Student Sign In** only (uses `ID` label instead of `Roll Number`; links to `/register`). |
| `/register` | Public | Student self-registration with unique ID (`roll_number` in API/DB) and **Time Slot** selection. |
| `/scanner` | Public (`noindex`) | Dedicated **Scanner Sign In** (no role tabs; redirects to `/scanner/dashboard`). |
| `/admin` | Public (`noindex`) | Dedicated **Admin Sign In** (no role tabs; redirects to `/admin/dashboard`). |
| `/student/dashboard` | `student` only | Student portal (protected route). |
| `/scanner/dashboard` | `scanner` only | Scanner portal (protected route). |
| `/admin/dashboard` | `admin` only | Admin portal (protected route). |
| `/unauthorized` | Authenticated / Public | Role-mismatch guard with **Back to My Dashboard** and **Sign Out & Switch Account**. |
| `/privacy`, `/terms` | Public | Legal policy pages. |

- Visiting a login URL while already signed in as **that same role** redirects straight to that role's dashboard.
- Visiting a different role's login URL while already signed in displays a clean banner (*"Signed in as `<Role>` — sign out to switch accounts"*) with **Go to My Dashboard** and **Sign Out & Switch Account**, avoiding `/unauthorized` redirect loops on browser Back navigation.
- Role mismatches during login never persist wrong-role JWT tokens; signing out clears both `localStorage` and any in-memory Axios `Authorization` header.

---

## Dashboards

- **Student Dashboard (`/student/dashboard`):**
  - Clean layout showing **Selected Time Slot**, **Latest Scan Status**, profile card, and individual QR pass (view & PNG download).
  - Edit Profile allows updating `full_name`, `email`, and profile photo only (`roll_number`, `time_slot`, and `assigned_slot` remain read-only).
  - Simplified by removing Successful Entries, Entry History tab, header Refresh button, and Refresh Time banner.
- **Scanner Dashboard (`/scanner/dashboard`):**
  - Live `html5-qrcode` camera scanner that **auto-starts on mount** (removed Start Camera button, paused placeholder, 3 KPI stat cards, header Refresh button, and Refresh Time banner).
  - Shows green **Entry Approved** or red **INVALID** result panels (highlighting booked slot vs. current IST time on wrong-slot scans) and **Recent Scan Activity**.
- **Admin Dashboard (`/admin/dashboard`):**
  - Clean header (removed duplicate Refresh button and Refresh Time banner).
  - KPI overview cards (`Total Students` with S1/S2/S3 breakdown, `Active Students`, `Successful Entries`, `Rejected Entries`), **Students** management (search, filter, view, edit, activate/deactivate), **Scanners** account management, and filterable **Scan History**.

---

## Key Rules & Security

- **Fixed Daily Slots (`Asia/Kolkata` server time):**
  - `slot_1`: **`12:00 PM – 12:30 PM`** (`12:00` inclusive, `12:30` exclusive)
  - `slot_2`: **`12:30 PM – 1:00 PM`** (`12:30` inclusive, `13:00` exclusive)
  - `slot_3`: **`1:00 PM – 1:30 PM`** (`13:00` inclusive, `13:30` exclusive)
- **Unique Student ID:** `students.roll_number` is strictly `UNIQUE` (trimmed & uppercased). Duplicate registrations return HTTP `409 Conflict` with `"This roll number is already registered."`.
- **QR Privacy:** QR codes encode only the random `qr_passes.token` (`secrets.token_urlsafe(32)`), never student personal details.
- **Duplicate Check-In Prevention:** Atomic row-level lock (`SELECT ... FOR UPDATE` on `students`) plus a PostgreSQL partial unique index (`uq_entry_logs_one_success_per_student_ist_day`) ensure at most one successful entry per student per IST calendar date. Every scan attempt (success or rejected) is logged.
- **Upload & Header Hardening:** Profile photo uploads validate JPEG/PNG/WEBP magic bytes (max 5 MB); `photo_url` allows only `https://`, `http://`, or `/uploads/`; backend attaches security headers (`nosniff`, `DENY`, `strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self)`, and HSTS when `APP_ENV=production`).

---

## Getting Started (Windows PowerShell)

### 1. PostgreSQL Setup

```powershell
psql -U postgres -c "CREATE USER slotsync_user WITH PASSWORD 'your-strong-password';"
psql -U postgres -c "CREATE DATABASE slotsync OWNER slotsync_user;"
psql -U postgres -c "GRANT ALL PRIVILEGES ON DATABASE slotsync TO slotsync_user;"
```

### 2. Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Configure environment (first time only)
Copy-Item .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(48))"
# Set DATABASE_URL and SECRET_KEY in backend\.env

# Run migrations and bootstrap first Admin account
alembic upgrade head
python -m app.utils.create_admin
```

*(Note: `DATABASE_URL` values using `postgresql://` or `postgres://` are automatically normalized to `postgresql+psycopg2://` to match `psycopg2-binary`.)*

### 3. Local Single-Origin Testing (`http://127.0.0.1:8000`)

Build the frontend with `VITE_API_BASE_URL=` empty (same-origin requests) so FastAPI serves both the React SPA (`frontend/dist/`) and the API from one origin:

```powershell
# 1. Build frontend for same-origin serving (keep VITE_API_BASE_URL= empty in frontend\.env)
cd frontend
npm.cmd install
npm.cmd run build

# 2. Start FastAPI backend serving both frontend and API
cd ..\backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload
```

Test URLs:
- Student Login: `http://127.0.0.1:8000/` and `http://127.0.0.1:8000/login`
- Scanner Login: `http://127.0.0.1:8000/scanner`
- Admin Login: `http://127.0.0.1:8000/admin`
- Health check: `http://127.0.0.1:8000/health`
- Swagger UI: `http://127.0.0.1:8000/docs`

*(For separate frontend hot-reload dev mode, set `VITE_API_BASE_URL=http://127.0.0.1:8000` in `frontend/.env` and run `npm.cmd run dev` on `http://localhost:3000`.)*

---

## Production Deployment (Vercel + Render)

When deploying the frontend and backend separately:

- **Vercel (Frontend):**
  - Set `VITE_API_BASE_URL` to your Render backend URL (e.g. `https://<your-api>.onrender.com`).
  - Optionally set `VITE_SITE_URL` to your Vercel domain for SEO canonical tags, and replace `YOUR_PRODUCTION_DOMAIN` in `frontend/public/robots.txt` and `frontend/public/sitemap.xml`.
- **Render (Backend + PostgreSQL):**
  - Set `CORS_ORIGINS` to your Vercel frontend URL (e.g. `https://<your-app>.vercel.app`), plus `APP_ENV=production`, `DATABASE_URL`, and `SECRET_KEY`.
  - Run `alembic upgrade head` against production PostgreSQL before serving traffic.
  - **Note on Render Free Tier:** Free instances spin down after inactivity, so the first request after idle time may take **~30–60 seconds** to wake up.

See [DEPLOYMENT.md](DEPLOYMENT.md) for HTTPS headers, automated PostgreSQL backups (`pg_dump` / `pg_restore`), and monitoring guidance.

---

## API Overview

| Area | Endpoints |
| --- | --- |
| Health & Slots | `GET /health`, `GET /api/v1/slots` |
| Auth | `POST /api/v1/auth/register`, `POST /api/v1/auth/student/login`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me` |
| Students | `GET /api/v1/students/me`, `PATCH /api/v1/students/me`, `POST /api/v1/students/me/photo`, `POST /api/v1/students`, `GET /api/v1/students`, `GET/PATCH/DELETE /api/v1/students/{id}`, `PATCH /api/v1/students/{id}/status` |
| QR Passes | `GET /api/v1/qr-passes/me`, `GET /api/v1/qr-passes/me/image`, `POST /api/v1/qr-passes/generate/{student_id}`, `GET /api/v1/qr-passes/{student_id}`, `GET /api/v1/qr-passes/{student_id}/image`, `POST /api/v1/qr-passes/{pass_id}/revoke` |
| Entry Logs | `POST /api/v1/entries/scan`, `GET /api/v1/entries/logs/me`, `GET /api/v1/entries/logs` |
| Admin | `POST /api/v1/admin/scanners`, `POST /api/v1/admin/admins`, `POST /api/v1/admin/students`, `GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/{id}/status`, `GET /api/v1/admin/stats`, `GET /api/v1/admin/entries` |

---

## Testing & Build

```powershell
# Backend tests (from SlotSync/)
backend\.venv\Scripts\pytest.exe -v backend

# Frontend production build (from SlotSync/frontend/)
npm.cmd run build
```

---

## Troubleshooting

- **Camera access:** Browser camera scanning (`html5-qrcode`) requires `localhost` or `HTTPS` and camera permission granted in the browser. Close other apps using the webcam if you see a device-in-use error, and use the camera selector dropdown if multiple cameras are attached.
- **CORS:** Ensure the frontend origin is listed in `CORS_ORIGINS` inside `backend/.env` (or Render environment variables in production).
- **PowerShell `npm` error:** Use `npm.cmd` instead of `npm` if `npm.ps1` is blocked by execution policy.
- **Windows timezone error:** `tzdata` is included in `backend/requirements.txt` for `ZoneInfo("Asia/Kolkata")`.
