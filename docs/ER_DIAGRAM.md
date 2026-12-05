# MediCare — ER Diagram

Full DDL: [`database/schema.sql`](../database/schema.sql) (PostgreSQL 15+).

```mermaid
erDiagram
    users ||--o| doctors : "has profile (1-1)"
    users ||--o| patients : "has profile (1-1)"

    patients ||--o{ appointments : books
    doctors  ||--o{ appointments : "is booked for"

    appointments ||--o| prescriptions : "results in (max 1)"
    doctors  ||--o{ prescriptions : writes
    patients ||--o{ prescriptions : receives
    prescriptions ||--|{ prescription_items : contains
    medicines ||--o{ prescription_items : "prescribed as"

    patients ||--o{ orders : places
    prescriptions |o--o{ orders : "ordered from (optional)"
    orders ||--|{ order_items : contains
    medicines ||--o{ order_items : "sold as"

    lab_tests ||--o{ lab_bookings : "booked as"
    patients ||--o{ lab_bookings : books
    doctors |o--o{ lab_bookings : "orders (optional)"
    prescriptions |o--o{ lab_bookings : "linked to (optional)"

    appointments ||--o| reviews : "reviewed once"
    doctors ||--o{ reviews : receives
    patients ||--o{ reviews : writes

    symptom_mappings {
        bigint id PK
        varchar keyword "e.g. fever, chest pain"
        varchar specialization "e.g. General Physician"
    }
    users {
        bigint id PK
        varchar name
        varchar email UK "unique, case-insensitive"
        varchar password_hash "bcrypt"
        varchar phone "10 digits"
        user_role role "ADMIN | DOCTOR | PATIENT | PHARMACIST"
        boolean is_active "soft delete"
        timestamptz created_at
        timestamptz updated_at
    }
    doctors {
        bigint id PK
        bigint user_id FK,UK
        varchar specialization "indexed"
        varchar qualifications
        int experience_years
        numeric consultation_fee
        numeric rating "0-5"
        text bio
        time start_time
        time end_time
        int slot_duration_minutes
        smallint weekly_off "0=Sun..6=Sat"
        boolean is_available
    }
    patients {
        bigint id PK
        bigint user_id FK,UK
        date date_of_birth
        gender_type gender
        varchar blood_group
        text address
        text allergies
        varchar emergency_contact
    }
    appointments {
        bigint id PK
        bigint patient_id FK
        bigint doctor_id FK
        date appointment_date
        time slot_time
        text reason
        appointment_status status "CONFIRMED | COMPLETED | CANCELLED | NO_SHOW"
        numeric consultation_fee "copied at booking"
    }
    prescriptions {
        bigint id PK
        bigint appointment_id FK,UK
        bigint doctor_id FK
        bigint patient_id FK
        text notes
    }
    medicines {
        bigint id PK
        varchar name
        varchar category
        numeric price
        int stock ">= 0"
        date expiry_date
        boolean is_active
    }
    prescription_items {
        bigint id PK
        bigint prescription_id FK "cascade delete"
        bigint medicine_id FK
        varchar dose
        varchar frequency
        varchar duration
        int quantity ">= 1"
    }
    orders {
        bigint id PK
        bigint patient_id FK
        bigint prescription_id FK "nullable"
        numeric total_amount
        order_status status "PENDING | DELIVERED | CANCELLED"
    }
    order_items {
        bigint id PK
        bigint order_id FK
        bigint medicine_id FK
        int quantity
        numeric unit_price "copied at order time"
    }
    lab_tests {
        bigint id PK
        varchar name UK
        numeric price
        int turnaround_hours
    }
    lab_bookings {
        bigint id PK
        bigint patient_id FK
        bigint lab_test_id FK
        bigint ordered_by_doctor_id FK "nullable"
        bigint prescription_id FK "nullable"
        date booking_date
        lab_booking_status status "BOOKED | SAMPLE_COLLECTED | REPORT_READY"
        varchar report_url
    }
    reviews {
        bigint id PK
        bigint appointment_id FK,UK
        bigint doctor_id FK
        bigint patient_id FK
        int rating "1-5"
        text comment
    }
```

## Constraints that enforce business rules in the database

| Rule | How the DB enforces it |
|---|---|
| R1 No double-booking | Partial unique index `(doctor_id, appointment_date, slot_time) WHERE status <> 'CANCELLED'`. A cancelled slot becomes free again. |
| R3 Patient can't be in two places at once | Partial unique index `(patient_id, appointment_date, slot_time) WHERE status <> 'CANCELLED'` |
| R4 Stock never negative | `CHECK (stock >= 0)` + stock decrement inside a transaction |
| R5 Rx only for that doctor's own appointment | Composite FK `(appointment_id, doctor_id, patient_id) → appointments(id, doctor_id, patient_id)` |
| 1 appointment = max 1 Rx | `UNIQUE (appointment_id)` on prescriptions |
| R7 Unique email, valid phone | Unique index on `LOWER(email)`, `CHECK (phone ~ '^[0-9]{10}$')` |
| Rating 1–5, quantity ≥ 1, prices ≥ 0 | `CHECK` constraints |

## Database function: `doctor_day_slots(doctor_id, date)`

Builds every slot of one doctor on one day from the doctor's timings and flags each slot as `is_booked` (a non-cancelled appointment holds it) and `is_past`. It returns no rows on the doctor's weekly off. One function is used by the slot picker, the "next available slot" on doctor cards, the availability filter, and booking/reschedule validation, so the slot rules exist in exactly one place.

`symptom_mappings` is a standalone lookup table (no FK). It maps symptom keywords to a specialization so patients can search "fever" and find General Physicians.

## Differences from the simplified ER diagram in the task PDF (and why)

1. **`lab_tests` split into `lab_tests` + `lab_bookings`.** The figure shows a single `lab_tests` table with `patient_id`, while the table list in section 6 has a master list plus a booking table. The split avoids repeating test name and price for every booking.
2. **Prescription ↔ appointment is 1–1.** The figure labels it "1–N". Section 6 says "1 appointment = max 1 prescription", so `appointment_id` is UNIQUE.
3. **Doctor timings are stored as columns** (`start_time`, `end_time`, `slot_duration_minutes`, `weekly_off`) instead of JSON. This lets the backend generate slots and validate R2 (outside timings / weekly off) without parsing JSON.
4. **`date_of_birth` instead of `age`.** A stored age goes out of date every year. Age is calculated from the date of birth.
5. **Price snapshots** (`appointments.consultation_fee`, `order_items.unit_price`, `lab_bookings.price`). If a doctor's fee or a medicine's price changes later, past revenue figures stay correct.

## Edge cases handled by the schema

- **Two patients book the same slot at the same moment.** The unique index lets only one insert succeed. The backend turns the other one's error into `409 Slot already booked`.
- **Doctor deactivated after a booking.** `is_available = false` hides the doctor from search and blocks new bookings. Existing appointments stay, and admin can cancel them.
- **Deleting a medicine that is in a prescription.** It is soft-deleted (`is_active = false`), so old prescriptions still show it. FKs have no cascade, so a hard delete is blocked.
- **Account deletion vs appointment history.** Users are deactivated (`is_active = false`), never deleted, so their appointments, prescriptions and orders remain for records.
