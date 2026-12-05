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
