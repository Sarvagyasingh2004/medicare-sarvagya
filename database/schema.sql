-- =====================================================================
-- MediCare - Smart Hospital & Pharmacy Management System
-- Database schema (DDL only) - PostgreSQL 15+
--
-- Run:  psql -U postgres -d medicare -f database/schema.sql
--
-- Design rules followed:
--   * Every table has a surrogate primary key (id BIGSERIAL).
--   * Every relationship is a real FOREIGN KEY.
--   * Business rules that the DB can guarantee are enforced HERE
--     (unique slots, stock >= 0, rating 1-5 ...). The backend checks them
--     too, so the user gets a friendly message, but the DB is the last
--     line of defence (e.g. two requests arriving at the same millisecond).
--   * Nothing that has history is ever hard-deleted: users, doctors and
--     medicines are soft-deleted with is_active / is_available flags.
-- =====================================================================

-- Start clean (safe to re-run during development)
DROP TABLE IF EXISTS symptom_mappings, reviews, lab_bookings, lab_tests, order_items, orders,
    prescription_items, prescriptions, medicines, appointments,
    patients, doctors, users CASCADE;
DROP TYPE IF EXISTS user_role, gender_type, appointment_status,
    order_status, lab_booking_status CASCADE;
DROP FUNCTION IF EXISTS set_updated_at CASCADE;
DROP FUNCTION IF EXISTS doctor_next_free_slot(BIGINT, INT);
DROP FUNCTION IF EXISTS doctor_day_slots CASCADE;

-- ---------------------------------------------------------------------
-- ENUM types (a column that may only hold one of a fixed list of values)
-- ---------------------------------------------------------------------
CREATE TYPE user_role          AS ENUM ('ADMIN', 'DOCTOR', 'PATIENT', 'PHARMACIST');
CREATE TYPE gender_type        AS ENUM ('MALE', 'FEMALE', 'OTHER');
CREATE TYPE appointment_status AS ENUM ('CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW');
CREATE TYPE order_status       AS ENUM ('PENDING', 'DELIVERED', 'CANCELLED');
CREATE TYPE lab_booking_status AS ENUM ('BOOKED', 'SAMPLE_COLLECTED', 'REPORT_READY');

-- ---------------------------------------------------------------------
-- Helper: keep updated_at current on every UPDATE
-- ---------------------------------------------------------------------
CREATE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================================================
-- 1. users - one row per login (all 4 roles)
-- =====================================================================
CREATE TABLE users (
    id             BIGSERIAL    PRIMARY KEY,
    name           VARCHAR(100) NOT NULL,
    email          VARCHAR(150) NOT NULL,
    password_hash  VARCHAR(255) NOT NULL,                 -- bcrypt hash, never plain text
    phone          VARCHAR(10),
    role           user_role    NOT NULL DEFAULT 'PATIENT',
    is_active      BOOLEAN      NOT NULL DEFAULT TRUE,    -- soft delete / deactivate
    token_version  INT          NOT NULL DEFAULT 0,    -- +1 on password change: older login tokens stop working
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_users_email_format CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    CONSTRAINT chk_users_phone_format CHECK (phone IS NULL OR phone ~ '^[0-9]{10}$')   -- R7
);
-- R7: email unique across ALL users, case-insensitive (Priya@x.com = priya@x.com)
CREATE UNIQUE INDEX uq_users_email_lower ON users (LOWER(email));
CREATE INDEX idx_users_role ON users (role);

-- =====================================================================
-- 2. doctors - profile for users with role DOCTOR (1 user = 1 doctor)
-- =====================================================================
CREATE TABLE doctors (
    id                     BIGSERIAL     PRIMARY KEY,
    user_id                BIGINT        NOT NULL UNIQUE REFERENCES users(id),
    specialization         VARCHAR(80)   NOT NULL,      -- also used as "department"
    qualifications         VARCHAR(255),
    experience_years       INT           NOT NULL DEFAULT 0,
    consultation_fee       NUMERIC(10,2) NOT NULL,
    rating                 NUMERIC(2,1)  NOT NULL DEFAULT 0,   -- average of reviews, 0.0-5.0
    bio                    TEXT,
    -- Timings stored as real columns (not JSON) so the backend can
    -- generate slots and validate R2 easily.
    start_time             TIME          NOT NULL DEFAULT '10:00',
    end_time               TIME          NOT NULL DEFAULT '17:00',
    slot_duration_minutes  INT           NOT NULL DEFAULT 30,
    weekly_off             SMALLINT,                    -- 0=Sunday ... 6=Saturday (same as JS getDay()); NULL = no off day
    is_available           BOOLEAN       NOT NULL DEFAULT TRUE,   -- R9: false => hidden from search, cannot be booked
    created_at             TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_doctors_experience CHECK (experience_years >= 0),
    CONSTRAINT chk_doctors_fee        CHECK (consultation_fee >= 0),
    CONSTRAINT chk_doctors_rating     CHECK (rating BETWEEN 0 AND 5),
    CONSTRAINT chk_doctors_timings    CHECK (start_time < end_time),
    CONSTRAINT chk_doctors_slot       CHECK (slot_duration_minutes BETWEEN 5 AND 120),
    CONSTRAINT chk_doctors_weekly_off CHECK (weekly_off IS NULL OR weekly_off BETWEEN 0 AND 6)
);
CREATE INDEX idx_doctors_specialization ON doctors (specialization);

-- =====================================================================
-- 3. patients - profile for users with role PATIENT (1 user = 1 patient)
-- =====================================================================
CREATE TABLE patients (
    id                 BIGSERIAL    PRIMARY KEY,
    user_id            BIGINT       NOT NULL UNIQUE REFERENCES users(id),
    date_of_birth      DATE,                          -- age is calculated from this, so it never goes stale
    gender             gender_type,
    blood_group        VARCHAR(3),
    address            TEXT,
    allergies          TEXT,
    emergency_contact  VARCHAR(10),
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_patients_dob         CHECK (date_of_birth IS NULL OR date_of_birth <= CURRENT_DATE),
    CONSTRAINT chk_patients_blood_group CHECK (blood_group IS NULL OR blood_group IN
                                         ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
    CONSTRAINT chk_patients_emergency   CHECK (emergency_contact IS NULL OR emergency_contact ~ '^[0-9]{10}$')
);

-- =====================================================================
-- 4. appointments - a patient booking a doctor's slot
-- =====================================================================
CREATE TABLE appointments (
    id                BIGSERIAL          PRIMARY KEY,
    patient_id        BIGINT             NOT NULL REFERENCES patients(id),
    doctor_id         BIGINT             NOT NULL REFERENCES doctors(id),
    appointment_date  DATE               NOT NULL,
    slot_time         TIME               NOT NULL,
    reason            TEXT,
    status            appointment_status NOT NULL DEFAULT 'CONFIRMED',
    consultation_fee  NUMERIC(10,2)      NOT NULL,   -- fee copied at booking time, so revenue history
                                                      -- doesn't change if the doctor raises the fee later
    created_at        TIMESTAMPTZ        NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ        NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_appointments_fee CHECK (consultation_fee >= 0),
    -- lets prescriptions reference (id, doctor_id, patient_id) together - see R5 below
    CONSTRAINT uq_appointments_id_doctor_patient UNIQUE (id, doctor_id, patient_id)
);
-- R1: no double-booking. Only ONE active (non-cancelled) appointment per
-- doctor + date + slot. A cancelled slot becomes free again.
-- (Partial unique index - a PostgreSQL feature MySQL does not have.)
CREATE UNIQUE INDEX uq_appointments_doctor_slot
    ON appointments (doctor_id, appointment_date, slot_time)
    WHERE status <> 'CANCELLED';
-- R3 (S): a patient cannot hold two active appointments at the same date + time
-- (with the same or a different doctor).
CREATE UNIQUE INDEX uq_appointments_patient_slot
    ON appointments (patient_id, appointment_date, slot_time)
    WHERE status <> 'CANCELLED';
CREATE INDEX idx_appointments_doctor_date ON appointments (doctor_id, appointment_date);   -- today's queue
CREATE INDEX idx_appointments_patient     ON appointments (patient_id, appointment_date);  -- my appointments
CREATE INDEX idx_appointments_date        ON appointments (appointment_date);              -- admin 7-day chart

-- =====================================================================
-- 5. prescriptions - written by the doctor for ONE appointment
-- =====================================================================
CREATE TABLE prescriptions (
    id              BIGSERIAL    PRIMARY KEY,
    appointment_id  BIGINT       NOT NULL UNIQUE,     -- 1 appointment = max 1 prescription
    doctor_id       BIGINT       NOT NULL REFERENCES doctors(id),
    patient_id      BIGINT       NOT NULL REFERENCES patients(id),
    notes           TEXT,                              -- diagnosis / advice
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    -- R5 at DB level: the doctor_id and patient_id saved here MUST be the
    -- same doctor and patient as on the appointment. You cannot attach a
    -- prescription to some other doctor's appointment.
    CONSTRAINT fk_prescriptions_appointment
        FOREIGN KEY (appointment_id, doctor_id, patient_id)
        REFERENCES appointments (id, doctor_id, patient_id)
);
CREATE INDEX idx_prescriptions_patient ON prescriptions (patient_id);
CREATE INDEX idx_prescriptions_doctor  ON prescriptions (doctor_id);

-- =====================================================================
-- 6. medicines - pharmacy master list + stock
-- =====================================================================
CREATE TABLE medicines (
    id           BIGSERIAL     PRIMARY KEY,
    name         VARCHAR(120)  NOT NULL,
    category     VARCHAR(60)   NOT NULL,     -- Tablet, Syrup, Capsule, Injection ...
    description  TEXT,
    price        NUMERIC(10,2) NOT NULL,
    stock        INT           NOT NULL DEFAULT 0,
    expiry_date  DATE          NOT NULL,     -- R8: expired => cannot be ordered
    is_active    BOOLEAN       NOT NULL DEFAULT TRUE,   -- soft delete (old prescriptions still point here)
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_medicines_price CHECK (price >= 0),
    CONSTRAINT chk_medicines_stock CHECK (stock >= 0)   -- R4: stock can NEVER go negative
);
CREATE INDEX idx_medicines_name_lower ON medicines (LOWER(name));   -- case-insensitive search (R10)
-- No two ACTIVE medicines with the same name (case-insensitive). Deleted ones
-- don't count, so a deleted "Paracetamol" can be re-added as a new medicine.
CREATE UNIQUE INDEX uq_medicines_active_name ON medicines (LOWER(name)) WHERE is_active;
CREATE INDEX idx_medicines_stock      ON medicines (stock);         -- low-stock (< 10) alert

-- =====================================================================
-- 7. prescription_items - medicines inside a prescription (join table)
-- =====================================================================
CREATE TABLE prescription_items (
    id               BIGSERIAL    PRIMARY KEY,
    prescription_id  BIGINT       NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
    medicine_id      BIGINT       NOT NULL REFERENCES medicines(id),
    dose             VARCHAR(50)  NOT NULL,   -- e.g. "500 mg"
    frequency        VARCHAR(50)  NOT NULL,   -- e.g. "1-0-1" or "Twice a day"
    duration         VARCHAR(50)  NOT NULL,   -- e.g. "5 days"
    quantity         INT          NOT NULL DEFAULT 1,   -- how many units to buy
    instructions     VARCHAR(255),            -- e.g. "After food"

    CONSTRAINT chk_prescription_items_qty CHECK (quantity >= 1),
    CONSTRAINT uq_prescription_items_medicine UNIQUE (prescription_id, medicine_id)
);

-- =====================================================================
-- 8. orders + order_items - patient buys medicines from the pharmacy
-- =====================================================================
CREATE TABLE orders (
    id               BIGSERIAL     PRIMARY KEY,
    patient_id       BIGINT        NOT NULL REFERENCES patients(id),
    prescription_id  BIGINT        REFERENCES prescriptions(id),   -- NULL = ordered without Rx (OTC)
    total_amount     NUMERIC(10,2) NOT NULL DEFAULT 0,
    status           order_status  NOT NULL DEFAULT 'PENDING',
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_orders_total CHECK (total_amount >= 0)
);
CREATE INDEX idx_orders_patient ON orders (patient_id);
CREATE INDEX idx_orders_status  ON orders (status);
CREATE INDEX idx_orders_created ON orders (created_at);   -- "medicine spend this month", revenue

CREATE TABLE order_items (
    id           BIGSERIAL     PRIMARY KEY,
    order_id     BIGINT        NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    medicine_id  BIGINT        NOT NULL REFERENCES medicines(id),
    quantity     INT           NOT NULL,
    unit_price   NUMERIC(10,2) NOT NULL,   -- price copied at order time

    CONSTRAINT chk_order_items_qty   CHECK (quantity >= 1),
    CONSTRAINT chk_order_items_price CHECK (unit_price >= 0),
    CONSTRAINT uq_order_items_medicine UNIQUE (order_id, medicine_id)
);

-- =====================================================================
-- 9. lab_tests (master list) + lab_bookings (patient books a test)
-- =====================================================================
CREATE TABLE lab_tests (
    id                BIGSERIAL     PRIMARY KEY,
    name              VARCHAR(120)  NOT NULL UNIQUE,   -- CBC, Lipid Profile, HbA1c ...
    description       TEXT,
    price             NUMERIC(10,2) NOT NULL,
    turnaround_hours  INT           NOT NULL,
    is_active         BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_lab_tests_price      CHECK (price >= 0),
    CONSTRAINT chk_lab_tests_turnaround CHECK (turnaround_hours > 0)
);

CREATE TABLE lab_bookings (
    id                    BIGSERIAL          PRIMARY KEY,
    patient_id            BIGINT             NOT NULL REFERENCES patients(id),
    lab_test_id           BIGINT             NOT NULL REFERENCES lab_tests(id),
    ordered_by_doctor_id  BIGINT             REFERENCES doctors(id),        -- set when a doctor orders it from the Rx screen
    prescription_id       BIGINT             REFERENCES prescriptions(id),  -- optional link to that Rx
    booking_date          DATE               NOT NULL,
    price                 NUMERIC(10,2)      NOT NULL,   -- price copied at booking time
    status                lab_booking_status NOT NULL DEFAULT 'BOOKED',
    report_url            VARCHAR(500),                  -- filled when status = REPORT_READY
    created_at            TIMESTAMPTZ        NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ        NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_lab_bookings_price  CHECK (price >= 0),
    CONSTRAINT chk_lab_bookings_report CHECK (status <> 'REPORT_READY' OR report_url IS NOT NULL)
);
CREATE INDEX idx_lab_bookings_patient ON lab_bookings (patient_id);
CREATE INDEX idx_lab_bookings_status  ON lab_bookings (status);

-- =====================================================================
-- 10. reviews (bonus) - one review per completed visit
-- =====================================================================
CREATE TABLE reviews (
    id              BIGSERIAL    PRIMARY KEY,
    appointment_id  BIGINT       NOT NULL UNIQUE,   -- only one review per visit
    doctor_id       BIGINT       NOT NULL REFERENCES doctors(id),
    patient_id      BIGINT       NOT NULL REFERENCES patients(id),
    rating          INT          NOT NULL,
    comment         TEXT,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5),
    -- review must belong to the same doctor + patient as the visit
    CONSTRAINT fk_reviews_appointment
        FOREIGN KEY (appointment_id, doctor_id, patient_id)
        REFERENCES appointments (id, doctor_id, patient_id)
    -- "only after a COMPLETED visit" is checked in the backend service
);
CREATE INDEX idx_reviews_doctor ON reviews (doctor_id);

-- =====================================================================
-- 11. symptom_mappings - lets patients search by symptom
--     e.g. "fever" -> General Physician, "chest pain" -> Cardiologist
--     Kept in the DB (not hard-coded) so the admin can extend it.
-- =====================================================================
CREATE TABLE symptom_mappings (
    id              BIGSERIAL    PRIMARY KEY,
    keyword         VARCHAR(60)  NOT NULL,
    specialization  VARCHAR(80)  NOT NULL,
    CONSTRAINT uq_symptom_mappings UNIQUE (keyword, specialization)
);

-- =====================================================================
-- doctor_day_slots(doctor, date) - THE single source of truth for slots.
--
-- Returns every slot of one doctor on one day, built from the doctor's
-- timings, with two flags:
--   is_booked : a non-cancelled appointment already holds it
--   is_past   : the date/time has already gone by
-- Returns NO rows if the date is the doctor's weekly off.
--
-- Used by: slot picker API, "next available slot" on doctor cards,
-- availability filter, and booking/reschedule validation (rule R2).
--
--   SELECT * FROM doctor_day_slots(1, CURRENT_DATE);
--    slot_time | is_booked | is_past
--   -----------+-----------+---------
--    10:00:00  | t         | t
--    10:30:00  | f         | f   ...
-- =====================================================================
CREATE FUNCTION doctor_day_slots(p_doctor_id BIGINT, p_date DATE)
RETURNS TABLE (slot_time TIME, is_booked BOOLEAN, is_past BOOLEAN) AS $$
    SELECT s.ts::TIME AS slot_time,
           EXISTS (
               SELECT 1 FROM appointments a
                WHERE a.doctor_id = d.id
                  AND a.appointment_date = p_date
                  AND a.slot_time = s.ts::TIME
                  AND a.status <> 'CANCELLED'
           ) AS is_booked,
           (p_date + s.ts::TIME) <= LOCALTIMESTAMP AS is_past
      FROM doctors d
     CROSS JOIN LATERAL generate_series(
               p_date + d.start_time,
               p_date + d.end_time - make_interval(mins => d.slot_duration_minutes),
               make_interval(mins => d.slot_duration_minutes)
           ) AS s(ts)
     WHERE d.id = p_doctor_id
       AND (d.weekly_off IS NULL OR EXTRACT(DOW FROM p_date)::INT <> d.weekly_off)
     ORDER BY 1;
$$ LANGUAGE sql STABLE;

-- First free slot of a doctor within the next p_days days.
-- Checks one day at a time and stops at the first day that has a free slot,
-- instead of building every slot of every day and sorting them (much faster
-- for the doctor list). Uses doctor_day_slots(), so the rules stay in one place.
CREATE FUNCTION doctor_next_free_slot(p_doctor_id BIGINT, p_days INT)
RETURNS TABLE (slot_date DATE, slot_time TIME) AS $$
DECLARE
    v_day DATE;
BEGIN
    FOR i IN 0..p_days LOOP
        v_day := CURRENT_DATE + i;
        RETURN QUERY
            SELECT v_day, s.slot_time
              FROM doctor_day_slots(p_doctor_id, v_day) s
             WHERE NOT s.is_booked AND NOT s.is_past
             ORDER BY s.slot_time
             LIMIT 1;
        IF FOUND THEN
            RETURN;
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql STABLE;

-- ---------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------
CREATE TRIGGER trg_users_updated         BEFORE UPDATE ON users         FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_doctors_updated       BEFORE UPDATE ON doctors       FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_patients_updated      BEFORE UPDATE ON patients      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_appointments_updated  BEFORE UPDATE ON appointments  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_prescriptions_updated BEFORE UPDATE ON prescriptions FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_medicines_updated     BEFORE UPDATE ON medicines     FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_orders_updated        BEFORE UPDATE ON orders        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_lab_bookings_updated  BEFORE UPDATE ON lab_bookings  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
