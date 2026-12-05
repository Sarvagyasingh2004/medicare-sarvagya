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
| PATCH | `/change-password` | Any | Body: `currentPassword, newPassword`. |

Rules: password 6–72 chars with a letter and a number; phone = 10-digit Indian mobile; email unique (case-insensitive) → `409`; login is rate-limited (20 failed attempts / 15 min → `429`).

---

## Doctors — `/api/doctors` (Patient, Admin)

| Method | Path | Description |
|---|---|---|
| GET | `/` | Search + filter + sort + paginate active doctors. |
| GET | `/specializations` | Specializations with doctor counts (for filter chips). |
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
| R3 Patient already has an appointment at that time (any doctor) | `409 You already have an appointment at this time with …` |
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
