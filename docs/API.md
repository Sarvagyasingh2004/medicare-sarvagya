# MediCare API Reference

Base URL: `http://localhost:4000/api`

**Auth:** protected endpoints need the header `Authorization: Bearer <token>` (token from `/auth/login`).
Missing/invalid token → `401`. Logged in but wrong role → `403`.

**Response shape**

```jsonc
// success
{ "success": true, "message": "optional", "data": { ... }, "meta": { "page": 1, "limit": 10, "total": 37, "totalPages": 4 } }
// error
{ "success": false, "message": "Validation failed", "errors": [{ "field": "email", "message": "Enter a valid email address" }] }
```

**Pagination (all lists):** `?page=1&limit=10` (limit max 50). Search is case-insensitive partial match.

---

## Auth — `/api/auth`

| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/register` | Public | Register a **patient**. Body: `name, email, password, phone`. Returns token + user. |
| POST | `/login` | Public | Body: `email, password`. Returns `{ token, user: { id, name, email, phone, role } }`. |
| POST | `/logout` | Any | Client deletes its token (JWT is stateless). |
| GET | `/me` | Any | Current user + role profile (patient health info / doctor practice info). |
| PATCH | `/me` | Any | Update `name, phone`; patient: `dateOfBirth, gender, bloodGroup, address, allergies, emergencyContact`; doctor: `specialization, qualifications, experienceYears, consultationFee, bio, startTime, endTime, slotDurationMinutes, weeklyOff`. |
| PATCH | `/change-password` | Any | Body: `currentPassword, newPassword`. Returns a fresh `token`; every token issued before the change stops working (`401`). |

Rules: name = letters (any language), spaces and `. ' -`; password 6–72 chars with a letter and a number; phone = 10-digit Indian mobile; email unique (case-insensitive) → `409`; login is rate-limited (20 failed attempts / 15 min → `429`). Tokens are HS256 JWTs (algorithm pinned on verify); the user is re-loaded on every request, so deactivated accounts are rejected immediately.

---

## Doctors — `/api/doctors` (Patient, Admin)

| Method | Path | Description |
|---|---|---|
| GET | `/` | Search + filter + sort + paginate active doctors. |
| GET | `/specializations` | Specializations with doctor counts (for filter chips). Any logged-in role. |
| GET | `/:id` | Profile: bio, qualifications, fee, timings, weekly off, rating, next free slot, latest 5 reviews. |
| GET | `/:id/reviews` | All reviews, paginated. |
| GET | `/:id/slots?date=YYYY-MM-DD` | Live slots for one day: `AVAILABLE` / `BOOKED` / `PAST`. |

**`GET /api/doctors` query params**

| Param | Example | Notes |
|---|---|---|
| `search` | `fever`, `Mehta`, `derma`, `I have chest pain` | Matches doctor name, specialization, **or symptom** (via `symptom_mappings` table). |
| `specialization` | `Cardiologist` | Exact, case-insensitive. |
| `minExperience` | `10` | Years. |
| `minRating` | `4.5` | 0–5. |
| `minFee`, `maxFee` | `300`, `800` | `minFee ≤ maxFee`. |
| `availability` | `today` \| `tomorrow` | Only doctors with at least one free slot that day. |
| `sort` | `rating` (default) \| `fee_low` \| `fee_high` \| `experience` \| `name` | |

**Example card**

```json
{
  "id": 1, "name": "Dr. Arjun Rao", "specialization": "Cardiologist",
  "qualifications": "MBBS, MD (Medicine), DM (Cardiology) - AIIMS Delhi",
  "experienceYears": 12, "consultationFee": 800, "rating": 4.3, "reviewCount": 3,
  "nextAvailableSlot": { "date": "2026-12-06", "time": "10:30" }
}
```

**Example slots response**

```json
{
  "doctorId": 1, "date": "2026-12-06", "isWorkingDay": true, "slotDurationMinutes": 30, "availableCount": 7,
  "slots": [ { "time": "10:00", "status": "BOOKED" }, { "time": "10:30", "status": "AVAILABLE" } ]
}
```

On a weekly off: `isWorkingDay: false`, `slots: []`, `message: "Doctor is not available on Sundays (weekly off)"`.

Rules: deactivated doctors are hidden from search and return `404` to patients (R9). Slots for a past date or more than 60 days ahead → `400` (R2).

---

## Appointments — `/api/appointments`

| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/` | Patient, Admin | Book. Body: `doctorId, date, slotTime, reason` (+ `patientId` when admin books). Returns the appointment with its ID. |
| GET | `/` | Patient (own), Doctor (own), Admin (all) | List. Query: `scope=upcoming\|past\|today\|all`, `status`, `date`, `dateFrom`, `dateTo`, `search` (patient/doctor name, specialization, reason, or ID), admin: `doctorId`, `patientId`. |
| GET | `/queue?date=` | Doctor (own), Admin (`doctorId` required) | Day queue in slot order (default today) with patient age, gender, blood group, allergies + summary counts. |
| GET | `/:id` | Owner patient / doctor, Admin | One appointment (includes `prescriptionId`, `canCancel`, `canReschedule`). |
| PATCH | `/:id/cancel` | Patient (own), Admin | Cancel. Frees the slot. |
| PATCH | `/:id/reschedule` | Patient (own), Admin | Body: `date, slotTime`. Same doctor, new free slot. |
| PATCH | `/:id/status` | Doctor (own), Admin | Body: `status: COMPLETED \| NO_SHOW`. |

**Status flow:** `CONFIRMED → COMPLETED` / `NO_SHOW` (doctor) or `CANCELLED` (patient/admin). The other three are final.

**Business rules enforced on the backend**

| Rule | Error |
|---|---|
| R1 Slot already taken (also guarded by a partial UNIQUE index, so simultaneous bookings can't both win) | `409 Slot already booked, please pick another` |
| R2 Past date / passed time / weekly off / outside timings / not on the slot grid / > 60 days ahead | `400 Invalid date…` / `400 Invalid slot…` |
| R3 Cancel/reschedule a completed, no-show, cancelled or already-passed appointment | `400` |
| R3 Patient already has an overlapping appointment (any doctor, any slot length) | `409 You already have an appointment at 10:30 with … that overlaps this time` |
| Doctor marks NO_SHOW before the slot time (COMPLETED early is allowed: patients can come early) | `400 Cannot mark a no-show before the slot time (12:00)` |
| Doctor timings change would strand upcoming visits (admin `PATCH /admin/doctors/:id` or doctor `PATCH /auth/me`) | `409 N upcoming appointment(s) would not fit the new timings …` |
| R6 Patient/doctor accessing someone else's appointment | `403` (lists are always scoped to the logged-in user) |
| R9 Booking or rescheduling with a deactivated doctor | `400 … is not accepting appointments` |
| Marking a future-day appointment completed/no-show | `400` |

**Example booking**

```http
POST /api/appointments
Authorization: Bearer <patient token>

{ "doctorId": 1, "date": "2026-12-08", "slotTime": "11:00", "reason": "Chest pain while walking" }
```
```json
{
  "success": true,
  "message": "Appointment confirmed! Your appointment ID is #61",
  "data": {
    "id": 61, "date": "2026-12-08", "slotTime": "11:00", "status": "CONFIRMED", "consultationFee": 800,
    "patient": { "id": 1, "name": "Priya Sharma" }, "doctor": { "id": 1, "name": "Dr. Arjun Rao", "specialization": "Cardiologist" },
    "prescriptionId": null, "canCancel": true, "canReschedule": true
  }
}
```

**Tests:** `backend/tests/appointments.api.test.mjs` runs 55 checks covering all the rules above, including a race test where 5 patients book the same slot at once and exactly one succeeds. Run it with `npm run db:reset`, `npm run dev`, then `npm run test:api`.

---

## Medicines — `/api/medicines`

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/` | Any logged-in | List. Query: `search` (name/category/description), `category`, `stockStatus=in_stock\|low_stock\|out_of_stock\|expired\|expiring_soon`, `sort=name\|price_low\|price_high\|stock_low\|expiry`, `includeInactive=true` (staff only). |
| GET | `/categories` | Any | Categories with counts. |
| GET | `/alerts` | Pharmacist, Admin | Low-stock (< 10), out-of-stock, expired and expiring-in-30-days lists + counts. |
| GET | `/:id` | Any | One medicine (deleted ones: staff only). |
| POST | `/` | Pharmacist, Admin | Create: `name, category, description?, price ≥ 0, stock ≥ 0, expiryDate` (not in the past). Duplicate name → `409`. |
| PATCH | `/:id` | Pharmacist, Admin | Update any field; `isActive: true` restores a deleted medicine. Renaming or restoring onto a name another active medicine already uses → `409`. |
| POST | `/:id/restock` | Pharmacist, Admin | Body `{ quantity }`. Atomic `stock = stock + quantity`. |
| DELETE | `/:id` | Pharmacist, Admin | **Soft delete** (`is_active = false`): old prescriptions and orders keep pointing to it. |

Active medicine names are unique (case-insensitive). This is checked in the service and enforced by the partial unique index `uq_medicines_active_name ... WHERE is_active`, so a deleted name can be reused.

Every medicine carries computed flags: `isLowStock`, `isOutOfStock`, `isExpired`, `isExpiringSoon`, `canOrder`.

---

## Prescriptions — `/api/prescriptions`

| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/` | Doctor (own visits), Admin | Body: `appointmentId, notes?, items[], labTestIds?`. Item: `medicineId, dose, frequency, duration, quantity, instructions?`. |
| GET | `/` | Patient (own), Doctor (written by them), Pharmacist, Admin | List with medicine names. Query: `search` (patient, doctor, notes or medicine name), `patientId`, `doctorId`. |
| GET | `/:id` | Same as list | Full Rx for detail/print: doctor, patient (age, allergies), visit, medicines with **live pharmacy availability** (`AVAILABLE / PARTIAL / OUT_OF_STOCK / EXPIRED / DISCONTINUED`), estimated total, lab tests, linked orders. |
| PUT | `/:id` | Doctor (author), Admin | Edit `notes` and/or replace `items`. |

**Rules**
- R5: Rx only for an existing appointment of **that doctor's** patient (`403` otherwise), only after the visit is `COMPLETED` (`400`), max one per appointment (`409`). The patient and doctor on the Rx are copied from the appointment, never from the request, and a composite FK checks it in the DB too.
- Medicines must exist and not be discontinued. The same medicine can't appear twice. Max 15 items.
- Lab tests ordered with the Rx become `lab_bookings` linked to it (status `BOOKED`).
- Once the patient has a non-cancelled order from the Rx, its medicines are locked (notes stay editable).

---

## Orders (pharmacy) — `/api/orders`

| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/` | Patient | Checkout. Body: `items: [{ medicineId, quantity }]`, `prescriptionId?`. Prices come from the DB, never from the client. |
| GET | `/` | Patient (own), Pharmacist, Admin | Query: `status`, `search` (patient, order ID, medicine), `dateFrom`, `dateTo`, `patientId` (staff). |
| GET | `/:id` | Owner patient, Pharmacist, Admin | Items with unit price and line totals. |
| PATCH | `/:id/status` | Pharmacist, Admin | `DELIVERED` or `CANCELLED` (only from `PENDING`). Cancelling puts the stock back. |
| PATCH | `/:id/cancel` | Patient (own) | Cancel own `PENDING` order. Stock is restored. |

**How checkout protects stock (R4, R8)**
1. All rows of the ordered medicines are locked with `SELECT … FOR UPDATE` (in id order, so there are no deadlocks). Simultaneous orders for the same medicine are processed one after another.
2. Every item is checked and **all problems are returned at once**: `"X is out of stock"`, `"Only 8 left in stock for X"` (with `available: 8`, so the UI can offer to cap), `"X has expired and cannot be ordered"`, `"X is no longer available"`.
3. Stock is decremented and the order is created **in the same transaction**. Any failure rolls everything back.
4. `CHECK (stock >= 0)` in the schema is the final guard.

When ordering from a prescription, it must be the patient's own and every item must be on it.

## Running the API tests

```bash
npm run dev          # terminal 1
npm run test:api     # terminal 2: 154 checks across appointments, medicines, prescriptions, orders
```
The runner resets the database before each suite and once more at the end, so you're left with clean demo data.

---

## Lab tests — `/api/lab-tests` (catalogue) and `/api/lab-bookings`

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/lab-tests` | Any | Test catalogue (name, price, turnaround hours). `search`, `includeInactive` (admin). |
| POST | `/lab-tests` | Admin | Add a test. Duplicate name → `409`. |
| PATCH | `/lab-tests/:id` | Admin | Edit / deactivate (`isActive: false`). |
| POST | `/lab-bookings` | Patient, Doctor, Admin | Patient: `{ labTestId, bookingDate }` (today … +30 days). Doctor: `{ labTestId, patientId, prescriptionId? }`, only for patients they have seen. Same test on the same day while still in progress → `409`. |
| GET | `/lab-bookings` | Patient (own), Doctor (ordered by them), Admin | `status`, `search` (test or patient name), `patientId`. |
| GET | `/lab-bookings/:id` | Same | One booking. |
| PATCH | `/lab-bookings/:id/status` | Admin (lab staff) | `{ status: "SAMPLE_COLLECTED" }`. Status only moves forward, and the sample can't be collected before the booking date (`400`). |
| POST | `/lab-bookings/:id/report` | Admin | `multipart/form-data`, field **`report`**: PDF/PNG/JPG, max 5 MB → status `REPORT_READY`. |
| GET | `/lab-bookings/:id/report` | Owner patient, ordering doctor, Admin | Downloads the file (`Content-Disposition: attachment`; the header is exposed via CORS so the frontend can read the file name). |

**Status flow:** `BOOKED → SAMPLE_COLLECTED → REPORT_READY` (the last step only by uploading a report; the DB `CHECK` also requires `report_url` for `REPORT_READY`).

**Security:** reports are medical data, so they are **not** served as public static files. The download endpoint checks the token and ownership first. Uploaded files get a generated name (the user's file name is never used, which blocks `../` path tricks). The file type and size are checked, and the file is deleted if the request fails afterwards.

Doctors can also order tests while writing a prescription (`labTestIds` in `POST /api/prescriptions`).

---

## Reviews (bonus) — `/api/reviews`

| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/` | Patient | `{ appointmentId, rating (1–5, whole number), comment? }`. Only for the patient's **own COMPLETED** visit, once per visit (`409` on a second try). |

The doctor's `rating` is recalculated as the average of all their reviews **in the same transaction**. The doctor row is locked first, so two reviews submitted at the same moment both count. Appointments include `canReview: true` when the visit is completed and not yet reviewed. Reviews are read at `GET /api/doctors/:id/reviews` (patient names shortened to "Priya S." for privacy).

---

## Dashboards — `GET /api/dashboard`

One endpoint: it returns the dashboard for the **logged-in user's role** (`data.role` tells the frontend which layout to render). Every number is computed live from the database, so changing a row changes the dashboard.

| Role | What's inside |
|---|---|
| **Patient** | `kpis`: upcomingAppointments, activePrescriptions (last 30 days), labReportsReady, medicineSpendThisMonth, pendingOrders · `nextAppointment` · `recentVisits` (last 5, `displayStatus` = COMPLETED / REPORT_READY / CANCELLED / NO_SHOW) · `notifications` (appointment in next 48 h, report ready, order delivered) |
| **Doctor** | `today`: queue summary + `nextPatient` · `kpis`: todayAppointments, waitingToday, upcoming7Days, totalPatients, prescriptionsThisMonth, labReportsReady, rating, reviewCount · `charts.last7Days` (completed / no-show) · `recentPrescriptions` |
| **Pharmacist** | `kpis`: totalMedicines, lowStock, outOfStock, expired, expiringSoon, pendingOrders, deliveredToday, salesThisMonth · `stockAlerts` · `charts.salesLast7Days` · `pendingOrders` |
| **Admin** | `kpis`: totalPatients, totalDoctors, todaysAppointments, todaysCompleted, `revenue { total, consultations, medicines, labTests }`, pendingOrders, pendingLabTests, stockAlerts · `charts`: `appointmentsLast7Days` (bar), `patientsByDepartment` (donut), `revenueTrend` (6 months, line) · `tables`: latestAppointments, lowStockMedicines, recentRegistrations |

**Revenue** = consultation fees of **completed** visits + **non-cancelled** medicine orders + lab bookings. Fees and prices are the values copied at booking/order time, so later price changes don't rewrite history.

---

## Admin — `/api/admin` (Admin only)

| Method | Path | Description |
|---|---|---|
| GET | `/users` | All accounts. Query: `role`, `isActive`, `search` (name, email, phone). |
| PATCH | `/users/:id/status` | `{ isActive }`: activate / deactivate any account (soft delete). Response tells the admin how many **upcoming appointments** are affected. An admin can't deactivate themselves. |
| GET | `/doctors` | All doctors, including unavailable ones, with upcoming/completed visit counts. `search`, `isAvailable`. |
| POST | `/doctors` | Create a doctor account + profile: `name, email, password, phone, specialization, qualifications?, experienceYears, consultationFee, bio?, startTime, endTime, slotDurationMinutes, weeklyOff?`. |
| GET / PATCH | `/doctors/:id` | View / edit any field, including `isAvailable` (false → hidden from search, new bookings blocked; R9). |
| POST | `/pharmacists` | Create a pharmacist account. |
| GET | `/patients` | Patients with age, blood group, total visits, last visit. `search`, `isActive`. |
| GET / PATCH | `/patients/:id` | Details + stats (upcoming, prescriptions, orders, spend, lab tests) / edit profile. |
| GET | `/export/:resource` | CSV download: `appointments`, `orders`, `patients`, `doctors`. Optional `dateFrom`, `dateTo`. |

Admins also use the normal endpoints (`/api/appointments`, `/api/orders`, `/api/prescriptions`, `/api/lab-bookings`, `/api/medicines`), where they automatically see everything.

**CSV:** UTF-8 with BOM (opens correctly in Excel), proper quoting, and **CSV-injection protection** (cells starting with `= + - @` are prefixed with `'`, so a patient named `=cmd|calc` can't run a formula in Excel).

**Account deletion vs history:** accounts are never deleted, only deactivated. A deactivated user can't log in and their existing token stops working at once, but their appointments, prescriptions and orders stay for medical records and revenue reports.
