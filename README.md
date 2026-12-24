# SlotSync

**Smart College Mess Entry Management** — a full-stack web application for managing student mess entry slots, individual QR passes, live camera scanning, and audit logging.

---

## Architecture & Tech Stack

- **Backend (`backend/`):** Python, FastAPI, PostgreSQL, SQLAlchemy 2.0, Alembic, Pydantic v2, JWT (`python-jose`), `bcrypt` (`passlib`), `qrcode[pil]`, `tzdata`
- **Frontend (`frontend/`):** React 18, Vite, Tailwind CSS, React Router, Axios, `lucide-react`, `html5-qrcode`

```text
SlotSync/
├── backend/
│   ├── alembic/             # Database migrations (0001_initial_schema)
│   ├── app/
│   │   ├── api/routes/      # auth, slots, students, qr_passes, entries, admin, health
│   │   ├── core/            # config, security (JWT/bcrypt), exceptions
│   │   ├── database/        # SQLAlchemy Base, lazy engine & session factory
│   │   ├── models/          # User, Student, QRPass, EntryLog
│   │   ├── schemas/         # Pydantic v2 request/response models
│   │   ├── services/        # Business logic & atomic scan verification
│   │   └── utils/           # slots (Asia/Kolkata), qr, files, create_admin CLI
│   ├── tests/               # pytest suite (20 tests)
│   ├── .env.example
│   ├── alembic.ini
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── assets/          # SlotSync logo
    │   ├── components/      # QrCameraScanner, ProtectedRoute, Alert, Modal, etc.
    │   ├── context/         # AuthContext
    │   ├── hooks/           # useAuth
    │   ├── layouts/         # PublicLayout, DashboardLayout
    │   ├── pages/           # Landing, Login, Register, Student, Scanner, Admin
    │   └── services/        # Centralized Axios client & API service modules
    ├── .env.example
    ├── index.html
    ├── package.json
    └── vite.config.js       # Serves on http://localhost:3000
```

---

## Key Rules & Security

- **Fixed Daily Slots (`Asia/Kolkata` server time):**
  - **First Year:** `12:00 PM` (inclusive) – `12:45 PM` (exclusive)
  - **Second Year:** `12:45 PM` (inclusive) – `1:30 PM` (exclusive)
- **Roles:**
  - **Student:** Public registration (roll number, name, email, academic year, optional photo, password), login via roll number + password, view/download backend-issued QR pass, edit only `full_name`, `email`, and photo (`roll_number`, `academic_year`, and `assigned_slot` are locked).
  - **Scanner:** Admin-provisioned only. Uses live browser camera (`html5-qrcode`) to scan passes against `POST /api/v1/entries/scan`, views scan history and success/rejected stats.
  - **Admin:** Admin-provisioned only (`python -m app.utils.create_admin` for the first account). Manages student accounts, creates/toggles scanner accounts, views dashboard metrics and filtered audit logs.
- **QR Privacy:** QR codes encode only the random `qr_passes.token` (`secrets.token_urlsafe(32)`), never student personal details.
- **Duplicate Check-In Prevention:** Atomic row-level lock (`SELECT ... FOR UPDATE` on `students`) plus a PostgreSQL partial unique index (`uq_entry_logs_one_success_per_student_ist_day`) ensure at most one successful entry per student per IST calendar date. Every scan attempt (success or rejected) is logged.

---

## Getting Started (Windows PowerShell)

### 1. PostgreSQL Setup

```powershell
psql -U postgres -c "CREATE USER slotsync_user WITH PASSWORD 'your-strong-password';"
psql -U postgres -c "CREATE DATABASE slotsync OWNER slotsync_user;"
psql -U postgres -c "GRANT ALL PRIVILEGES ON DATABASE slotsync TO slotsync_user;"
```

### 2. Backend (`http://127.0.0.1:8000`)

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

# Start FastAPI server
uvicorn app.main:app --reload
```

- Health check: `http://127.0.0.1:8000/health`
- Swagger UI: `http://127.0.0.1:8000/docs`

### 3. Frontend (`http://localhost:3000`)

> **Note:** On Windows PowerShell setups where `npm.ps1` is blocked by execution policy, use `npm.cmd`.

```powershell
cd frontend
Copy-Item .env.example .env
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:3000` in your browser.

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
- **CORS:** Ensure the frontend URL (`http://localhost:3000` by default) is listed in `CORS_ORIGINS` inside `backend/.env`.
- **Windows timezone error:** `tzdata` is included in `backend/requirements.txt` for `ZoneInfo("Asia/Kolkata")`.
