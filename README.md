# MediCare – Smart Hospital & Pharmacy Management System

A full-stack web app for a hospital and its pharmacy. **Patients** find doctors and book live slots, **doctors** run their daily queue and write prescriptions, **pharmacists** manage stock and hand over orders, and **admins** see the whole hospital on a live dashboard. Every number on every screen comes from the database. Nothing is hard-coded.

> Skill evaluation task for **Cancard – Software Engineer Intern** · Sarvagya Singh

**The core flow, working end to end:** Priya searches *Cardiologist* → books Dr. Rao → Dr. Rao completes the visit and writes a prescription → Priya orders the medicines → **stock drops** → the **admin dashboard updates**.

### 🎥 Demo videos

| Video | What it shows |
|---|---|
| [**Part 1: full walkthrough**](https://www.loom.com/share/162954bd2651469181858995e85801d3) | Servers running → patient searches and books a slot → doctor completes the visit and writes a prescription → patient orders medicines and stock drops → admin dashboard updates |
| [**Part 2: race condition and stock edge cases**](https://www.loom.com/share/0ca6c0dc53284b1e8280fc59b5157ba7) | Two patients book the same slot at the same time: only the first is confirmed, the other is asked to pick another slot. Checkout only bills what is in stock |

Want to see the race under real load? With the API running, `npm run demo:race` (in `backend/`) fires 30 simultaneous bookings for one slot (exactly 1 wins) and 12 simultaneous orders for the last 6 units of a medicine (exactly 6 succeed, stock stops at 0).

---

## Contents

1. [Tech stack](#1-tech-stack)
2. [Screenshots](#2-screenshots)
3. [Setup in 10 minutes](#3-setup-in-10-minutes)
4. [Demo logins](#4-demo-logins)
5. [Features](#5-features)
6. [Business rules R1–R10](#6-business-rules-r1r10)
7. [Edge cases handled](#7-edge-cases-handled)
8. [Security](#8-security)
9. [Database design](#9-database-design)
10. [Testing](#10-testing)
11. [Folder structure](#11-folder-structure)
12. [Database dump & restore](#12-database-dump--restore)
13. [Limitations & next steps](#13-limitations--next-steps)

---

## 1. Tech stack

| Layer | Choice | Version | Why |
|---|---|---|---|
| Frontend | **React** + Vite | React 19.3, Vite 8.4 | Component model fits a multi-role dashboard; Vite gives fast dev builds |
| Routing | React Router | 8.5 | Nested routes + role guards |
| Styling | Tailwind CSS | 4.3 | Responsive layouts without a heavy UI kit |
| Forms | React Hook Form + Zod | 7.92 / 4.6 | Inline validation; the same Zod rules style as the backend |
| Charts | Recharts | 3.11 | Bar, donut and line charts drawn from API data |
| HTTP | Axios | 1.22 | Interceptors attach the JWT and handle 401 globally |
| Backend | **Node.js + Express** (REST) | Node ≥ 20 (tested on 24), Express 5.3 | Async errors are forwarded automatically in Express 5 |
| Auth | jsonwebtoken + bcryptjs | 9.0 / 3.0 | JWT (HS256) + bcrypt password hashing |
| Validation | Zod | 4.6 | Every body, query and URL parameter is validated |
| Security | helmet, cors, express-rate-limit | 8.3 / 2.8 / 8.7 | Security headers, origin allow-list, rate limits |
| Uploads | multer | 2.5 | Lab report upload (PDF/PNG/JPG, 5 MB) |
| Database | **PostgreSQL** via `pg` (SQL-first, no ORM) | PostgreSQL 15+ (tested on 16 and 18), pg 8.23 | Partial unique indexes, CHECK constraints, row locks and SQL functions enforce the rules |
| Run anywhere | Docker Compose (optional) | Postgres 16, Node 22, nginx 1.27 | `docker compose up --build` starts the database, API and web app |

**No ORM, on purpose:** the brief allows any ORM (Prisma, Sequelize, TypeORM) and I chose the plain `pg` driver. The important rules (no double booking, stock never negative) are enforced *inside* PostgreSQL with partial unique indexes, `SELECT … FOR UPDATE` row locks, CHECK constraints and SQL functions, which ORMs hide or don't support well. Plain SQL keeps those visible and easy to review. Every query is parameterised (`$1, $2`), so user input never becomes SQL.

---

## 2. Screenshots

| | |
|---|---|
| **Login + role cards** ![Login](docs/screenshots/01-login.png) | **Patient dashboard** ![Patient dashboard](docs/screenshots/02-patient-dashboard.png) |
| **Find a doctor** (search, filters, sort, next free slot) ![Doctor search](docs/screenshots/03-doctor-search.png) | **Book a slot** (live slots, booked/past disabled) ![Booking](docs/screenshots/04-booking.png) |
| **Doctor: today's queue** ![Queue](docs/screenshots/05-doctor-queue.png) | **Printable prescription** ![Prescription](docs/screenshots/06-prescription.png) |
| **Order from a prescription** (live stock check) ![Checkout](docs/screenshots/07-rx-checkout-stock-check.png) | **Pharmacist: stock alerts** ![Stock alerts](docs/screenshots/08-pharmacist-stock-alerts.png) |
| **Admin dashboard** (live charts) ![Admin dashboard](docs/screenshots/09-admin-dashboard.png) | **Lab desk** (collect sample → upload report) ![Lab desk](docs/screenshots/10-admin-lab-desk.png) |

**On a phone** (bottom navigation, cards instead of tables):

![Mobile](docs/screenshots/11-mobile.png)

---

## 3. Setup in 10 minutes

### Prerequisites

- **Node.js 20+** (`node -v`)
- **PostgreSQL 15+** running locally, with `psql` and `pg_dump` on your PATH (`psql --version`)

### Step 1 – Get the code

```bash
git clone https://github.com/Sarvagyasingh2004/medicare-sarvagya.git
cd medicare-sarvagya
```

### Step 2 – Create the database and restore the dump (one command)

```bash
createdb medicare
psql -d medicare -f database/medicare_dump.sql
```

Use `-U <user>` (and `-h localhost`) if your PostgreSQL needs a user, for example `psql -U postgres -h localhost -d medicare -f database/medicare_dump.sql`. The dump has the full schema and all demo data, and it can be restored again over an existing `medicare` database (it drops its own tables first).

> **Tip – fresh demo dates.** The dump is a snapshot, so its appointments have fixed dates. If you restore it days later, "today's queue" will be empty. For data relative to *today*, run `npm run db:reset` in `backend/` after Step 3. It rebuilds the schema and seed so today's queue, upcoming visits and recent orders line up with the current date.

### Step 3 – Backend (port 4000)

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env`:

| Variable | Set it to |
|---|---|
| `DATABASE_URL` | `postgresql://<user>:<password>@localhost:5432/medicare` |
| `JWT_SECRET` | A long random string. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. The server **refuses to start** with the example value. |

Leave everything else as it is, then start the API:

```bash
npm run dev            # API on http://localhost:4000  ->  check http://localhost:4000/api/health
```

### Step 4 – Frontend (port 5173)

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env   # VITE_API_URL=http://localhost:4000/api
npm run dev            # open http://localhost:5173
```

### Ports & environment

| What | URL / port | Config |
|---|---|---|
| Frontend (dev) | http://localhost:5173 | `frontend/.env` → `VITE_API_URL` |
| Frontend (production build, `npm run build && npm run preview`) | http://localhost:4173 | same |
| Backend API | http://localhost:4000/api | `backend/.env` → `PORT` (4000, because macOS uses 5000 for AirPlay) |
| PostgreSQL | localhost:5432, database `medicare` | `backend/.env` → `DATABASE_URL` |

### Or: run everything with Docker (optional)

If you have [Docker Desktop](https://www.docker.com/products/docker-desktop/), one command starts PostgreSQL, the API and the web app. No Node.js or PostgreSQL install is needed.

```bash
docker compose up --build
```

| What | URL |
|---|---|
| Web app | http://localhost:8080 |
| API | http://localhost:4000/api/health |
| PostgreSQL | localhost:5433 (user, password and database: `medicare`) |

- The database is created from `schema.sql` + `seed.sql` on the first start, so the demo dates are relative to today. For fresh demo data later: `docker compose down -v && docker compose up --build`.
- No secret is stored in the repo. If you don't set `JWT_SECRET` (in a `.env` next to `docker-compose.yml`), the API makes a random one at start-up, and logins reset when the container restarts.
- Stop a locally running `npm run dev` API first, because both use port 4000.

### Useful scripts (in `backend/`)

| Command | What it does |
|---|---|
| `npm run dev` | Start the API with auto-reload |
| `npm run db:reset` | Recreate the schema and load demo data with dates relative to today |
| `npm run db:dump` | Export the whole database to `database/medicare_dump.sql` |
| `npm run test:api` | Run the 9 API test suites (329 checks) against the running API, then reset the demo data |
| `npm run demo:race` | Live race-condition demo: 30 patients book the same slot at once (exactly 1 wins), then 12 people buy the last 6 units of a medicine at once (exactly 6 sold, stock stops at 0). Undoes its own changes |

---

## 4. Demo logins

Demo data only. These accounts exist so reviewers can try every role.

| Role | Email | Password | Try this |
|---|---|---|---|
| **Admin** | admin@medicare.in | admin123 | Dashboard charts, manage doctors/patients/users, CSV reports, lab desk |
| **Doctor** | dr.rao@medicare.in | doctor123 | Today's queue → Complete → write prescription (+ order lab tests) |
| **Patient** | priya@medicare.in | patient123 | Find doctor → book slot → order medicines from a prescription → lab tests |
| **Pharmacist** | pharma@medicare.in | pharma123 | Stock alerts, restock, hand over orders |

On the login page, clicking a role card fills in that role's demo email. Every other seeded patient (rahul@, ananya@, mohit@, sneha@, vikas@ @medicare.in) uses `patient123`, and every seeded doctor uses `doctor123`.

**5-minute demo:** log in as Priya → *Find Doctors* → search "Cardiologist" → *Book now* on Dr. Arjun Rao → pick a date and slot → *Confirm booking*. Then log in as Dr. Rao → *Today's Queue* → *Complete* → *Write prescription*. Back as the patient → *Prescriptions* → *Order medicines* → *Place order*. Watch the stock drop under the pharmacist and the counts change on the admin dashboard.

---

## 5. Features

**Everyone:** JWT login and registration (patients sign up; staff accounts are created by the admin), role-based navigation, a profile page and password change, responsive layout from 360 px phones to 1920 px screens, and loading, empty and error states on every page.

| Patient | Doctor | Pharmacist | Admin |
|---|---|---|---|
| Dashboard: next visit, active prescriptions, reports ready, medicine spend, notifications | Dashboard: today's numbers, 7-day chart, next patient | Dashboard: pending orders, sales chart, stock alerts | Dashboard: patients, doctors, today's visits, revenue + 3 charts (7-day appointments, patients by department, 6-month revenue) |
| Search doctors by name, specialization or **symptom** ("fever", "chest pain"); filter by fee, rating, experience, availability; sort; 10 per page | Today's queue in slot order with age, blood group, **allergies**; mark Complete / No-show | Medicine inventory: search, filter by stock/expiry, add/edit, **restock**, soft delete and restore | Manage doctors: add/edit profile, fee, working hours, slot length, weekly off; **availability switch** |
| Doctor profile with reviews and live slots | Write/edit prescriptions (medicines with dose, frequency, duration, quantity) and **order lab tests** from the same screen | Stock alerts: out of stock, low (<10), expired, expiring in 30 days | Manage patients (profile, history, stats) and all user accounts (activate/deactivate, add pharmacist) |
| Book, reschedule and cancel appointments; review a doctor after a visit | Printable prescription (Print / Save as PDF) | Hand over orders (Delivered) or cancel (stock goes back) | All appointments (cancel/move for a patient), orders, prescriptions, medicines |
| Pharmacy store + cart; **order a whole prescription in one click** with a live stock check | Lab tests ordered + report download | Prescriptions with live stock per medicine | Lab desk: collect sample → upload report; lab test catalogue |
| Lab tests: book, track status, **download report** | | | **CSV export**: appointments, orders, patients, doctors (with date range) |

---

## 6. Business rules R1–R10

All rules are enforced on the **backend**; the UI only adds friendly messages. Each one is covered by the API tests in `backend/tests/`.

| # | Rule | How it is enforced |
|---|---|---|
| R1 | No double booking of a slot | Partial unique index `(doctor_id, appointment_date, slot_time) WHERE status <> 'CANCELLED'` + service check → **409 "Slot already booked"**. 5 or 60 patients booking at the same instant → exactly 1 succeeds. |
| R2 | No past date/time, weekly off or slot outside timings | Slots come from one SQL function `doctor_day_slots()` (working hours, slot length, weekly off, booked, past) → **400** with a clear reason |
| R3 | Completed visits can't be cancelled/rescheduled; no two active visits at the same time | Status checks in the service; a patient's visits may not **overlap** even across doctors with different slot lengths (10:00–10:30 blocks 10:20–10:40) + partial unique index on `(patient_id, date, time)` → **400/409** |
| R4 | Stock never negative | Order runs in one transaction with `SELECT … FOR UPDATE` row locks + `CHECK (stock >= 0)` → **400 "Only X left in stock"**; nothing is saved if any line fails |
| R5 | Prescription only for the doctor's own completed visit | Ownership check + composite foreign key `(appointment_id, doctor_id, patient_id)` → **403/404** |
| R6 | Users see only their own data | Every query is scoped by the user id in the JWT → **403** on someone else's record; lists only ever return your own rows |
| R7 | Unique email, valid phone | Case-insensitive unique email (**409**); phone = 10-digit Indian mobile starting 6–9 (**400**) |
| R8 | Expired medicines can't be ordered | Rejected at checkout (**400**); "Expired" badge for patients; alert on the pharmacist and admin dashboards |
| R9 | Unavailable doctor hidden and can't be booked | Filtered out of search; booking and rescheduling return **400**. The admin sees how many upcoming visits still need attention. |
| R10 | Pagination + case-insensitive partial search on every list | `page` / `limit` (default 10, max 50) with `meta.total`; search uses `ILIKE` with `%`/`_` escaped |

Validation everywhere (frontend **and** backend): required fields, email/phone/date formats, password strength (6+ characters with a letter and a number), numbers ≥ 0, quantity ≥ 1, rating 1–5. Errors are shown inline next to the field.

---

## 7. Edge cases handled

| Edge case | What happens |
|---|---|
| **Two patients book the same slot at the same time** | The database's unique index lets exactly one insert succeed; the other gets *"Slot already booked, please pick another"* and the slot grid refreshes. Tested with 60 simultaneous requests. |
| **Doctor deactivated after a booking** | Existing appointments stay. The doctor disappears from search and new bookings or reschedules are refused. The admin is told how many upcoming visits are affected. |
| **Doctor's timings changed after bookings** | Changing hours, slot length or weekly off is refused (409) if any upcoming visit would no longer sit on the new slot grid. Otherwise a 10:30 visit could fall between new 20-minute slots 10:20 and 10:40, and both could be booked on top of it. The admin reschedules those visits first. |
| **Deleting a medicine that is in a prescription** | Soft delete (`is_active = false`). Old prescriptions and orders keep showing it; it can't be prescribed or ordered any more and can be restored. A new medicine may reuse the name; restoring the old one then returns 409. |
| **Account deactivation vs appointment history** | Accounts are deactivated, never deleted. All history stays; the user can't log in and their existing login stops working immediately. |
| Ordering the last units at the same moment | Row locks: 40 simultaneous orders for 8 units → exactly 8 sold, stock 0, never negative |
| Prices change after booking/ordering | The consultation fee and medicine unit price are copied into the appointment/order, so old records never change |
| Prescription edited after the patient ordered | Medicines are locked (notes can still be edited) so the order and the prescription always match |
| Lab sample before the visit date | Refused. Reports can only be uploaded after the sample is collected; the status only moves forward. |
| Times and "today" | Everything uses the hospital time zone (`APP_TIMEZONE=Asia/Kolkata`), so "past slot" is correct whatever the server's location |
| Doctor marks a no-show too early | Refused until the slot time has started (the button is disabled with "Available from 12:00"). Marking *Complete* early is allowed, since a patient can arrive early |
| Double-clicked "Save" / "Place order" | Buttons lock while saving; the backend also refuses a second prescription for the same visit (409) |

---

## 8. Security

- **Authentication:** bcrypt-hashed passwords; JWT signed with **HS256 (algorithm pinned)** and valid for 1 day. On every request the user is reloaded from the database, so role changes and deactivation apply immediately. The role inside the token is never trusted.
- **Password change logs out every other device:** each user has a `token_version`; changing the password increments it, so old tokens get 401. The current tab receives a fresh token.
- **Authorization:** 401 without a valid token, 403 for the wrong role, ownership checks on every record (R6).
- **Input:** Zod validation on every request; parameterised SQL only; sort fields come from an allow-list; NUL bytes rejected; 100 kb body limit; names limited to letters and `. ' -`.
- **Uploads:** type *and* real file signature checked (a renamed `.exe` is rejected), 5 MB limit, random file names (no path traversal), reports downloaded only through an authorised API call and never served as public files.
- **Abuse protection:** per-user rate limit (500 requests / 15 min, per IP when logged out), 20 failed logins / 15 min, 20 sign-ups / hour; server and database timeouts (protects against slow-request "slowloris" attacks); DB connection pool with fail-fast.
- **Browser:** helmet security headers, CORS allow-list, and a **Content-Security-Policy** in the production build (only our own scripts run, and requests can only go to our API). React escapes all text; stored and URL-based XSS payloads were tested on every page.
- **Secrets:** `.env` is git-ignored; the server refuses to start with the example JWT secret; in production, errors never include stack traces or internal messages.
- **No account enumeration:** the login error is the same for an unknown email and a wrong password.

---

## 9. Database design

13 tables, 19 indexes, CHECK constraints, `updated_at` triggers and SQL functions for slots (`doctor_day_slots`, `doctor_next_free_slot`). See [`docs/ER_DIAGRAM.md`](docs/ER_DIAGRAM.md) for the ER diagram and [`docs/API.md`](docs/API.md) for every endpoint.

`users` · `doctors` · `patients` · `appointments` · `prescriptions` · `prescription_items` · `medicines` · `orders` · `order_items` · `lab_tests` · `lab_bookings` · `reviews` · `symptom_mappings`

**Design decisions (where this differs from the brief's table, on purpose):**

| Brief suggests | I used | Why |
|---|---|---|
| `doctors.timings` as JSON/TEXT | `start_time`, `end_time`, `slot_duration_minutes`, `weekly_off` columns | PostgreSQL can generate and check slots itself (`doctor_day_slots()`), and bad hours are blocked by a CHECK constraint |
| `patients.age` | `date_of_birth` (age is calculated) | A stored age is wrong after the next birthday |
| A status-only `orders` table | `orders` + `order_items` with a copied `unit_price` | Several medicines per order; later price changes don't alter old orders |
| — | `symptom_mappings` table | Symptom search ("fever" → General Physician) comes from data, not code |
| — | `token_version` on `users` | Logs out old sessions after a password change |

---

## 10. Testing

```bash
cd backend && npm run test:api      # API must be running (npm run dev)
```

**9 suites, 329 checks, all passing:** appointments · medicines · prescriptions · orders · lab · reviews · dashboard · admin · security. They cover every rule R1–R10, every role's access (401/403), race conditions (parallel bookings, orders and restocks), CSV export safety, uploads and session rules. The suite resets the demo data when it finishes, and it passes on any weekday and at any time of day.

Also checked with Playwright during development (scripts not part of the repo):

- the full patient → doctor → pharmacy → admin story, through the UI
- every page for all 4 roles at 6 screen widths (no sideways scrolling, no console errors, 24 px+ tap targets)
- **axe-core** accessibility scan, with no WCAG 2.2 AA violations
- XSS, CSRF, CORS, slowloris and rate-limit attacks

---

## 11. Folder structure

```
medicare-sarvagya/
├── README.md
├── docker-compose.yml            Optional: Postgres + API + web with one command
├── frontend/                     React app (Vite)
│   ├── src/
│   │   ├── api/client.js         Axios instance: adds the JWT, handles 401
│   │   ├── context/              AuthContext (session), CartContext (per-user cart)
│   │   ├── routes/guards.jsx     ProtectedRoute (role check), public-only routes
│   │   ├── config/roles.js       Sidebar / bottom-nav items per role
│   │   ├── components/           ui/ (Button, Card, Modal…), booking/, prescriptions/, lab/, …
│   │   ├── pages/                auth/, patient/, doctor/, pharmacist/, admin/, shared/
│   │   ├── hooks/useFetch.js     Loading / error / refetch for API calls
│   │   └── utils/                Formatting, validation rules, secure file download
│   ├── .env.example
│   ├── Dockerfile + nginx.conf   Production build served by nginx
│   └── vite.config.js            Code splitting + Content-Security-Policy for builds
├── backend/                      Node.js + Express REST API
│   ├── src/
│   │   ├── server.js / app.js    Startup, middleware order, timeouts
│   │   ├── config/               env (validated), db pool + transactions, uploads
│   │   ├── middlewares/          auth (JWT + roles), validate (Zod), rate limits, errors
│   │   ├── modules/              auth, doctors, appointments, prescriptions, medicines,
│   │   │                         orders, lab, reviews, dashboard, admin
│   │   │                         (each: routes → controller → service + schemas)
│   │   └── utils/                AppError, pagination, SQL helpers, CSV
│   ├── scripts/                  db-reset.js, db-dump.js, race-demo.js
│   ├── tests/                    9 API test suites (npm run test:api)
│   ├── uploads/reports/          Lab reports (only the demo sample is committed)
│   ├── Dockerfile                API image (runs as a non-root user)
│   └── .env.example
├── database/
│   ├── schema.sql                Tables, constraints, indexes, triggers, SQL functions
│   ├── seed.sql                  Demo data with dates relative to today
│   └── medicare_dump.sql         Full dump (schema + data) - restore with one command
└── docs/
    ├── API.md                    Every endpoint: role, body, responses
    ├── ER_DIAGRAM.md             ER diagram (Mermaid)
    └── screenshots/
```

---

## 12. Database dump & restore

**Restore (one command):**

```bash
createdb medicare                                  # skip if it already exists
psql -d medicare -f database/medicare_dump.sql      # add -U <user> -h localhost if needed
```

Then start the backend and log in with any demo account. This was tested on a brand-new empty database: restore, start the API, log in as all 4 roles, search, and book.

**Create a new dump:**

```bash
cd backend && npm run db:dump      # writes database/medicare_dump.sql
```

The script runs `pg_dump --no-owner --no-privileges --clean --if-exists`. It also removes two lines that newer `pg_dump` versions (17.6+/18) add and that older PostgreSQL versions can't read, so the file restores on PostgreSQL 15 to 18.

---

## 13. Limitations & next steps

- **Payments, SMS/email and video calls are simulated** (out of scope): orders are "pay at the pharmacy counter" and notifications are in-app.
- **Login token in `localStorage`:** this is the brief's suggested approach. XSS risk is reduced by React's escaping, input rules and the CSP. An httpOnly-cookie session with CSRF protection would be stronger.
- **Logout is client-side:** JWTs are stateless, so a copied token works until it expires (1 day) unless the password is changed (which revokes all tokens) or the account is deactivated (blocked at once).
- **Rate-limit counters live in memory:** they reset on restart and aren't shared between servers. Several instances would need Redis.
- **Uploads on local disk:** fine for one server; production would use object storage (e.g. S3) behind the same authorised download endpoint.
- **One hospital, one time zone** (`APP_TIMEZONE`).
- **No CI yet:** the next step would be GitHub Actions running `docker compose up` + `npm run test:api` on every push.
- **Admin acts as lab staff:** a separate lab-technician role would be a small addition (the role check is one line per route).
