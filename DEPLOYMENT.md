# SlotSync Production Deployment, Backup & Monitoring Guide

This guide covers deploying **SlotSync** for a real-world college pilot using HTTPS, PostgreSQL backups, and monitoring. **Never commit real credentials, `.env` files, or secrets.**

---

## 1. Production Environment Variables

### Backend (`backend/.env` or platform secrets manager)

```env
APP_NAME=SlotSync
APP_ENV=production
DEBUG=false
LOG_LEVEL=INFO
API_V1_PREFIX=/api/v1

DATABASE_URL=postgresql+psycopg2://<DB_USER>:<DB_PASSWORD>@<DB_HOST>:5432/<DB_NAME>
SECRET_KEY=<generate-with-python-secrets-token-urlsafe-48>
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
SLOT_TIMEZONE=Asia/Kolkata
UPLOAD_DIR=/var/data/slotsync/uploads
CORS_ORIGINS=https://<YOUR_FRONTEND_DOMAIN>
```

### Frontend (build-time variables)

```env
VITE_API_BASE_URL=https://<YOUR_API_DOMAIN>
VITE_SITE_URL=https://<YOUR_FRONTEND_DOMAIN>
```

Before deploying the frontend, replace `YOUR_PRODUCTION_DOMAIN` in:
- `frontend/public/robots.txt`
- `frontend/public/sitemap.xml`

---

## 2. HTTPS Enforcement & Reverse Proxy

Browser camera access (`html5-qrcode`) **requires HTTPS** in production (browsers only allow `http://` on `localhost`).

Configure your hosting platform or reverse proxy (Nginx / Caddy / Cloudflare / Render / Vercel) to:
1. Terminate TLS with a valid certificate (e.g., Let's Encrypt).
2. Redirect all `HTTP` (port `80`) traffic to `HTTPS` (port `443`) with `301`.
3. Proxy `/api/` and `/uploads/` to FastAPI (`uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 2`).
4. Serve `frontend/dist` with SPA fallback (`try_files $uri $uri/ /index.html;`) and long-term caching on hashed `/assets/*` files.

When `APP_ENV=production`, SlotSync's backend automatically adds:
- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(self), microphone=(), geolocation=()`

*(Ensure your frontend host also serves matching headers for static HTML/JS/CSS responses, including `Permissions-Policy: camera=(self)` so mobile Chrome/Safari allow webcam scanning.)*

---

## 3. Production Database Migration & Admin Bootstrap

```bash
cd backend
pip install -r requirements.txt
alembic upgrade head
python -m app.utils.create_admin
```

Verify the health endpoint:
```bash
curl -fsS https://<YOUR_API_DOMAIN>/health
# Expected: {"status":"healthy","project":"SlotSync"}
```

---

## 4. Database Backup & Recovery Procedures

### Daily Automated Backup (`pg_dump`)
Run via cron (Linux) or Task Scheduler (Windows) storing encrypted off-host copies:

```bash
pg_dump --format=custom --no-owner --dbname="$DATABASE_URL" \
  --file="slotsync_$(date +%Y%m%d_%H%M%S).dump"
```

### Restore Procedure (`pg_restore`)
Test restores periodically against a staging database:

```bash
pg_restore --clean --if-exists --no-owner \
  --dbname="$TARGET_DATABASE_URL" \
  slotsync_YYYYMMDD_HHMMSS.dump
```

Also back up the `UPLOAD_DIR` directory (student profile photos) alongside database dumps.

---

## 5. Production Monitoring Recommendations

- **Uptime & Health Check:** Poll `GET /health` every 60 seconds (e.g., UptimeRobot, Better Stack, or cloud health probe) and alert on non-200 responses.
- **Error Tracking:** Capture structured backend logs (`slotsync` logger, `LOG_LEVEL=INFO`) and alert on HTTP `5xx` spikes. Optionally integrate Sentry for Python/React exception alerting.
- **Database Health:** Monitor PostgreSQL connection count, disk usage, slow queries, and daily backup exit codes.
- **Slot Time Accuracy:** Ensure server clock synchronization (NTP) is enabled so `Asia/Kolkata` slot cutoffs (`12:00 PM`, `12:45 PM`, `1:30 PM`) remain exact.
- **Post-Launch Smoke Test:** Register one pilot student, log in on Android Chrome and iPhone Safari, verify QR image display, scan via gate scanner (valid + duplicate rejection), and verify Admin dashboard stats.
