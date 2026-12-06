-- MediCare database dump (schema + data)
-- Generated: 2026-12-06T16:22:08.118Z
-- Restore:   createdb medicare && psql -d medicare -f database/medicare_dump.sql
-- Demo logins: admin@medicare.in/admin123 | dr.rao@medicare.in/doctor123 |
--              priya@medicare.in/patient123 | pharma@medicare.in/pharma123

--
-- PostgreSQL database dump
--


-- Dumped from database version 18.3 (Homebrew)
-- Dumped by pg_dump version 18.1

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public.reviews DROP CONSTRAINT IF EXISTS reviews_patient_id_fkey;
ALTER TABLE IF EXISTS ONLY public.reviews DROP CONSTRAINT IF EXISTS reviews_doctor_id_fkey;
ALTER TABLE IF EXISTS ONLY public.prescriptions DROP CONSTRAINT IF EXISTS prescriptions_patient_id_fkey;
ALTER TABLE IF EXISTS ONLY public.prescriptions DROP CONSTRAINT IF EXISTS prescriptions_doctor_id_fkey;
ALTER TABLE IF EXISTS ONLY public.prescription_items DROP CONSTRAINT IF EXISTS prescription_items_prescription_id_fkey;
ALTER TABLE IF EXISTS ONLY public.prescription_items DROP CONSTRAINT IF EXISTS prescription_items_medicine_id_fkey;
ALTER TABLE IF EXISTS ONLY public.patients DROP CONSTRAINT IF EXISTS patients_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.orders DROP CONSTRAINT IF EXISTS orders_prescription_id_fkey;
ALTER TABLE IF EXISTS ONLY public.orders DROP CONSTRAINT IF EXISTS orders_patient_id_fkey;
ALTER TABLE IF EXISTS ONLY public.order_items DROP CONSTRAINT IF EXISTS order_items_order_id_fkey;
ALTER TABLE IF EXISTS ONLY public.order_items DROP CONSTRAINT IF EXISTS order_items_medicine_id_fkey;
ALTER TABLE IF EXISTS ONLY public.lab_bookings DROP CONSTRAINT IF EXISTS lab_bookings_prescription_id_fkey;
ALTER TABLE IF EXISTS ONLY public.lab_bookings DROP CONSTRAINT IF EXISTS lab_bookings_patient_id_fkey;
ALTER TABLE IF EXISTS ONLY public.lab_bookings DROP CONSTRAINT IF EXISTS lab_bookings_ordered_by_doctor_id_fkey;
ALTER TABLE IF EXISTS ONLY public.lab_bookings DROP CONSTRAINT IF EXISTS lab_bookings_lab_test_id_fkey;
ALTER TABLE IF EXISTS ONLY public.reviews DROP CONSTRAINT IF EXISTS fk_reviews_appointment;
ALTER TABLE IF EXISTS ONLY public.prescriptions DROP CONSTRAINT IF EXISTS fk_prescriptions_appointment;
ALTER TABLE IF EXISTS ONLY public.doctors DROP CONSTRAINT IF EXISTS doctors_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.appointments DROP CONSTRAINT IF EXISTS appointments_patient_id_fkey;
ALTER TABLE IF EXISTS ONLY public.appointments DROP CONSTRAINT IF EXISTS appointments_doctor_id_fkey;
DROP TRIGGER IF EXISTS trg_users_updated ON public.users;
DROP TRIGGER IF EXISTS trg_prescriptions_updated ON public.prescriptions;
DROP TRIGGER IF EXISTS trg_patients_updated ON public.patients;
DROP TRIGGER IF EXISTS trg_orders_updated ON public.orders;
DROP TRIGGER IF EXISTS trg_medicines_updated ON public.medicines;
DROP TRIGGER IF EXISTS trg_lab_bookings_updated ON public.lab_bookings;
DROP TRIGGER IF EXISTS trg_doctors_updated ON public.doctors;
DROP TRIGGER IF EXISTS trg_appointments_updated ON public.appointments;
DROP INDEX IF EXISTS public.uq_users_email_lower;
DROP INDEX IF EXISTS public.uq_medicines_active_name;
DROP INDEX IF EXISTS public.uq_appointments_patient_slot;
DROP INDEX IF EXISTS public.uq_appointments_doctor_slot;
DROP INDEX IF EXISTS public.idx_users_role;
DROP INDEX IF EXISTS public.idx_reviews_doctor;
DROP INDEX IF EXISTS public.idx_prescriptions_patient;
DROP INDEX IF EXISTS public.idx_prescriptions_doctor;
DROP INDEX IF EXISTS public.idx_orders_status;
DROP INDEX IF EXISTS public.idx_orders_patient;
DROP INDEX IF EXISTS public.idx_orders_created;
DROP INDEX IF EXISTS public.idx_medicines_stock;
DROP INDEX IF EXISTS public.idx_medicines_name_lower;
DROP INDEX IF EXISTS public.idx_lab_bookings_status;
DROP INDEX IF EXISTS public.idx_lab_bookings_patient;
DROP INDEX IF EXISTS public.idx_doctors_specialization;
DROP INDEX IF EXISTS public.idx_appointments_patient;
DROP INDEX IF EXISTS public.idx_appointments_doctor_date;
DROP INDEX IF EXISTS public.idx_appointments_date;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_pkey;
ALTER TABLE IF EXISTS ONLY public.symptom_mappings DROP CONSTRAINT IF EXISTS uq_symptom_mappings;
ALTER TABLE IF EXISTS ONLY public.prescription_items DROP CONSTRAINT IF EXISTS uq_prescription_items_medicine;
ALTER TABLE IF EXISTS ONLY public.order_items DROP CONSTRAINT IF EXISTS uq_order_items_medicine;
ALTER TABLE IF EXISTS ONLY public.appointments DROP CONSTRAINT IF EXISTS uq_appointments_id_doctor_patient;
ALTER TABLE IF EXISTS ONLY public.symptom_mappings DROP CONSTRAINT IF EXISTS symptom_mappings_pkey;
ALTER TABLE IF EXISTS ONLY public.reviews DROP CONSTRAINT IF EXISTS reviews_pkey;
ALTER TABLE IF EXISTS ONLY public.reviews DROP CONSTRAINT IF EXISTS reviews_appointment_id_key;
ALTER TABLE IF EXISTS ONLY public.prescriptions DROP CONSTRAINT IF EXISTS prescriptions_pkey;
ALTER TABLE IF EXISTS ONLY public.prescriptions DROP CONSTRAINT IF EXISTS prescriptions_appointment_id_key;
ALTER TABLE IF EXISTS ONLY public.prescription_items DROP CONSTRAINT IF EXISTS prescription_items_pkey;
ALTER TABLE IF EXISTS ONLY public.patients DROP CONSTRAINT IF EXISTS patients_user_id_key;
ALTER TABLE IF EXISTS ONLY public.patients DROP CONSTRAINT IF EXISTS patients_pkey;
ALTER TABLE IF EXISTS ONLY public.orders DROP CONSTRAINT IF EXISTS orders_pkey;
ALTER TABLE IF EXISTS ONLY public.order_items DROP CONSTRAINT IF EXISTS order_items_pkey;
ALTER TABLE IF EXISTS ONLY public.medicines DROP CONSTRAINT IF EXISTS medicines_pkey;
ALTER TABLE IF EXISTS ONLY public.lab_tests DROP CONSTRAINT IF EXISTS lab_tests_pkey;
ALTER TABLE IF EXISTS ONLY public.lab_tests DROP CONSTRAINT IF EXISTS lab_tests_name_key;
ALTER TABLE IF EXISTS ONLY public.lab_bookings DROP CONSTRAINT IF EXISTS lab_bookings_pkey;
ALTER TABLE IF EXISTS ONLY public.doctors DROP CONSTRAINT IF EXISTS doctors_user_id_key;
ALTER TABLE IF EXISTS ONLY public.doctors DROP CONSTRAINT IF EXISTS doctors_pkey;
ALTER TABLE IF EXISTS ONLY public.appointments DROP CONSTRAINT IF EXISTS appointments_pkey;
ALTER TABLE IF EXISTS public.users ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.symptom_mappings ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.reviews ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.prescriptions ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.prescription_items ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.patients ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.orders ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.order_items ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.medicines ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.lab_tests ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.lab_bookings ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.doctors ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.appointments ALTER COLUMN id DROP DEFAULT;
DROP SEQUENCE IF EXISTS public.users_id_seq;
DROP TABLE IF EXISTS public.users;
DROP SEQUENCE IF EXISTS public.symptom_mappings_id_seq;
DROP TABLE IF EXISTS public.symptom_mappings;
DROP SEQUENCE IF EXISTS public.reviews_id_seq;
DROP TABLE IF EXISTS public.reviews;
DROP SEQUENCE IF EXISTS public.prescriptions_id_seq;
DROP TABLE IF EXISTS public.prescriptions;
DROP SEQUENCE IF EXISTS public.prescription_items_id_seq;
DROP TABLE IF EXISTS public.prescription_items;
DROP SEQUENCE IF EXISTS public.patients_id_seq;
DROP TABLE IF EXISTS public.patients;
DROP SEQUENCE IF EXISTS public.orders_id_seq;
DROP TABLE IF EXISTS public.orders;
DROP SEQUENCE IF EXISTS public.order_items_id_seq;
DROP TABLE IF EXISTS public.order_items;
DROP SEQUENCE IF EXISTS public.medicines_id_seq;
DROP TABLE IF EXISTS public.medicines;
DROP SEQUENCE IF EXISTS public.lab_tests_id_seq;
DROP TABLE IF EXISTS public.lab_tests;
DROP SEQUENCE IF EXISTS public.lab_bookings_id_seq;
DROP TABLE IF EXISTS public.lab_bookings;
DROP SEQUENCE IF EXISTS public.doctors_id_seq;
DROP TABLE IF EXISTS public.doctors;
DROP SEQUENCE IF EXISTS public.appointments_id_seq;
DROP TABLE IF EXISTS public.appointments;
DROP FUNCTION IF EXISTS public.set_updated_at();
DROP FUNCTION IF EXISTS public.doctor_next_free_slot(p_doctor_id bigint, p_days integer);
DROP FUNCTION IF EXISTS public.doctor_day_slots(p_doctor_id bigint, p_date date);
DROP TYPE IF EXISTS public.user_role;
DROP TYPE IF EXISTS public.order_status;
DROP TYPE IF EXISTS public.lab_booking_status;
DROP TYPE IF EXISTS public.gender_type;
DROP TYPE IF EXISTS public.appointment_status;
--
-- Name: appointment_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.appointment_status AS ENUM (
    'CONFIRMED',
    'COMPLETED',
    'CANCELLED',
    'NO_SHOW'
);


--
-- Name: gender_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.gender_type AS ENUM (
    'MALE',
    'FEMALE',
    'OTHER'
);


--
-- Name: lab_booking_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.lab_booking_status AS ENUM (
    'BOOKED',
    'SAMPLE_COLLECTED',
    'REPORT_READY'
);


--
-- Name: order_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.order_status AS ENUM (
    'PENDING',
    'DELIVERED',
    'CANCELLED'
);


--
-- Name: user_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.user_role AS ENUM (
    'ADMIN',
    'DOCTOR',
    'PATIENT',
    'PHARMACIST'
);


--
-- Name: doctor_day_slots(bigint, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.doctor_day_slots(p_doctor_id bigint, p_date date) RETURNS TABLE(slot_time time without time zone, is_booked boolean, is_past boolean)
    LANGUAGE sql STABLE
    AS $$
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
$$;


--
-- Name: doctor_next_free_slot(bigint, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.doctor_next_free_slot(p_doctor_id bigint, p_days integer) RETURNS TABLE(slot_date date, slot_time time without time zone)
    LANGUAGE plpgsql STABLE
    AS $$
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
$$;


--
-- Name: set_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: appointments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.appointments (
    id bigint NOT NULL,
    patient_id bigint NOT NULL,
    doctor_id bigint NOT NULL,
    appointment_date date NOT NULL,
    slot_time time without time zone NOT NULL,
    reason text,
    status public.appointment_status DEFAULT 'CONFIRMED'::public.appointment_status NOT NULL,
    consultation_fee numeric(10,2) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_appointments_fee CHECK ((consultation_fee >= (0)::numeric))
);


--
-- Name: appointments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.appointments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: appointments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.appointments_id_seq OWNED BY public.appointments.id;


--
-- Name: doctors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.doctors (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    specialization character varying(80) NOT NULL,
    qualifications character varying(255),
    experience_years integer DEFAULT 0 NOT NULL,
    consultation_fee numeric(10,2) NOT NULL,
    rating numeric(2,1) DEFAULT 0 NOT NULL,
    bio text,
    start_time time without time zone DEFAULT '10:00:00'::time without time zone NOT NULL,
    end_time time without time zone DEFAULT '17:00:00'::time without time zone NOT NULL,
    slot_duration_minutes integer DEFAULT 30 NOT NULL,
    weekly_off smallint,
    is_available boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_doctors_experience CHECK ((experience_years >= 0)),
    CONSTRAINT chk_doctors_fee CHECK ((consultation_fee >= (0)::numeric)),
    CONSTRAINT chk_doctors_rating CHECK (((rating >= (0)::numeric) AND (rating <= (5)::numeric))),
    CONSTRAINT chk_doctors_slot CHECK (((slot_duration_minutes >= 5) AND (slot_duration_minutes <= 120))),
    CONSTRAINT chk_doctors_timings CHECK ((start_time < end_time)),
    CONSTRAINT chk_doctors_weekly_off CHECK (((weekly_off IS NULL) OR ((weekly_off >= 0) AND (weekly_off <= 6))))
);


--
-- Name: doctors_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.doctors_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: doctors_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.doctors_id_seq OWNED BY public.doctors.id;


--
-- Name: lab_bookings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lab_bookings (
    id bigint NOT NULL,
    patient_id bigint NOT NULL,
    lab_test_id bigint NOT NULL,
    ordered_by_doctor_id bigint,
    prescription_id bigint,
    booking_date date NOT NULL,
    price numeric(10,2) NOT NULL,
    status public.lab_booking_status DEFAULT 'BOOKED'::public.lab_booking_status NOT NULL,
    report_url character varying(500),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_lab_bookings_price CHECK ((price >= (0)::numeric)),
    CONSTRAINT chk_lab_bookings_report CHECK (((status <> 'REPORT_READY'::public.lab_booking_status) OR (report_url IS NOT NULL)))
);


--
-- Name: lab_bookings_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.lab_bookings_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lab_bookings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.lab_bookings_id_seq OWNED BY public.lab_bookings.id;


--
-- Name: lab_tests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lab_tests (
    id bigint NOT NULL,
    name character varying(120) NOT NULL,
    description text,
    price numeric(10,2) NOT NULL,
    turnaround_hours integer NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_lab_tests_price CHECK ((price >= (0)::numeric)),
    CONSTRAINT chk_lab_tests_turnaround CHECK ((turnaround_hours > 0))
);


--
-- Name: lab_tests_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.lab_tests_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lab_tests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.lab_tests_id_seq OWNED BY public.lab_tests.id;


--
-- Name: medicines; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.medicines (
    id bigint NOT NULL,
    name character varying(120) NOT NULL,
    category character varying(60) NOT NULL,
    description text,
    price numeric(10,2) NOT NULL,
    stock integer DEFAULT 0 NOT NULL,
    expiry_date date NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_medicines_price CHECK ((price >= (0)::numeric)),
    CONSTRAINT chk_medicines_stock CHECK ((stock >= 0))
);


--
-- Name: medicines_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.medicines_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: medicines_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.medicines_id_seq OWNED BY public.medicines.id;


--
-- Name: order_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_items (
    id bigint NOT NULL,
    order_id bigint NOT NULL,
    medicine_id bigint NOT NULL,
    quantity integer NOT NULL,
    unit_price numeric(10,2) NOT NULL,
    CONSTRAINT chk_order_items_price CHECK ((unit_price >= (0)::numeric)),
    CONSTRAINT chk_order_items_qty CHECK ((quantity >= 1))
);


--
-- Name: order_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.order_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: order_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.order_items_id_seq OWNED BY public.order_items.id;


--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orders (
    id bigint NOT NULL,
    patient_id bigint NOT NULL,
    prescription_id bigint,
    total_amount numeric(10,2) DEFAULT 0 NOT NULL,
    status public.order_status DEFAULT 'PENDING'::public.order_status NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_orders_total CHECK ((total_amount >= (0)::numeric))
);


--
-- Name: orders_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.orders_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: orders_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.orders_id_seq OWNED BY public.orders.id;


--
-- Name: patients; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patients (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    date_of_birth date,
    gender public.gender_type,
    blood_group character varying(3),
    address text,
    allergies text,
    emergency_contact character varying(10),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_patients_blood_group CHECK (((blood_group IS NULL) OR ((blood_group)::text = ANY ((ARRAY['A+'::character varying, 'A-'::character varying, 'B+'::character varying, 'B-'::character varying, 'AB+'::character varying, 'AB-'::character varying, 'O+'::character varying, 'O-'::character varying])::text[])))),
    CONSTRAINT chk_patients_dob CHECK (((date_of_birth IS NULL) OR (date_of_birth <= CURRENT_DATE))),
    CONSTRAINT chk_patients_emergency CHECK (((emergency_contact IS NULL) OR ((emergency_contact)::text ~ '^[0-9]{10}$'::text)))
);


--
-- Name: patients_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.patients_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: patients_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.patients_id_seq OWNED BY public.patients.id;


--
-- Name: prescription_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prescription_items (
    id bigint NOT NULL,
    prescription_id bigint NOT NULL,
    medicine_id bigint NOT NULL,
    dose character varying(50) NOT NULL,
    frequency character varying(50) NOT NULL,
    duration character varying(50) NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    instructions character varying(255),
    CONSTRAINT chk_prescription_items_qty CHECK ((quantity >= 1))
);


--
-- Name: prescription_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.prescription_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: prescription_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.prescription_items_id_seq OWNED BY public.prescription_items.id;


--
-- Name: prescriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prescriptions (
    id bigint NOT NULL,
    appointment_id bigint NOT NULL,
    doctor_id bigint NOT NULL,
    patient_id bigint NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: prescriptions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.prescriptions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: prescriptions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.prescriptions_id_seq OWNED BY public.prescriptions.id;


--
-- Name: reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reviews (
    id bigint NOT NULL,
    appointment_id bigint NOT NULL,
    doctor_id bigint NOT NULL,
    patient_id bigint NOT NULL,
    rating integer NOT NULL,
    comment text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_reviews_rating CHECK (((rating >= 1) AND (rating <= 5)))
);


--
-- Name: reviews_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.reviews_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: reviews_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.reviews_id_seq OWNED BY public.reviews.id;


--
-- Name: symptom_mappings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.symptom_mappings (
    id bigint NOT NULL,
    keyword character varying(60) NOT NULL,
    specialization character varying(80) NOT NULL
);


--
-- Name: symptom_mappings_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.symptom_mappings_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: symptom_mappings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.symptom_mappings_id_seq OWNED BY public.symptom_mappings.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id bigint NOT NULL,
    name character varying(100) NOT NULL,
    email character varying(150) NOT NULL,
    password_hash character varying(255) NOT NULL,
    phone character varying(10),
    role public.user_role DEFAULT 'PATIENT'::public.user_role NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    token_version integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_users_email_format CHECK (((email)::text ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'::text)),
    CONSTRAINT chk_users_phone_format CHECK (((phone IS NULL) OR ((phone)::text ~ '^[0-9]{10}$'::text)))
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: appointments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments ALTER COLUMN id SET DEFAULT nextval('public.appointments_id_seq'::regclass);


--
-- Name: doctors id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctors ALTER COLUMN id SET DEFAULT nextval('public.doctors_id_seq'::regclass);


--
-- Name: lab_bookings id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_bookings ALTER COLUMN id SET DEFAULT nextval('public.lab_bookings_id_seq'::regclass);


--
-- Name: lab_tests id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_tests ALTER COLUMN id SET DEFAULT nextval('public.lab_tests_id_seq'::regclass);


--
-- Name: medicines id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medicines ALTER COLUMN id SET DEFAULT nextval('public.medicines_id_seq'::regclass);


--
-- Name: order_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items ALTER COLUMN id SET DEFAULT nextval('public.order_items_id_seq'::regclass);


--
-- Name: orders id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders ALTER COLUMN id SET DEFAULT nextval('public.orders_id_seq'::regclass);


--
-- Name: patients id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients ALTER COLUMN id SET DEFAULT nextval('public.patients_id_seq'::regclass);


--
-- Name: prescription_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription_items ALTER COLUMN id SET DEFAULT nextval('public.prescription_items_id_seq'::regclass);


--
-- Name: prescriptions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions ALTER COLUMN id SET DEFAULT nextval('public.prescriptions_id_seq'::regclass);


--
-- Name: reviews id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews ALTER COLUMN id SET DEFAULT nextval('public.reviews_id_seq'::regclass);


--
-- Name: symptom_mappings id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.symptom_mappings ALTER COLUMN id SET DEFAULT nextval('public.symptom_mappings_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Data for Name: appointments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.appointments (id, patient_id, doctor_id, appointment_date, slot_time, reason, status, consultation_fee, created_at, updated_at) FROM stdin;
22	6	1	2026-12-07	10:00:00	Chest tightness	CONFIRMED	800.00	2026-12-05 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
19	2	1	2026-11-06	10:00:00	Blood pressure follow-up	COMPLETED	800.00	2026-11-04 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
5	1	1	2026-11-30	11:00:00	Chest discomfort and breathlessness on climbing stairs	COMPLETED	800.00	2026-11-28 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
4	5	1	2026-12-06	12:00:00	ECG report review	CONFIRMED	800.00	2026-12-04 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
3	4	1	2026-12-06	11:30:00	Palpitations and dizziness	CONFIRMED	800.00	2026-12-04 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
1	2	1	2026-12-06	10:00:00	Chest pain on exertion	CONFIRMED	800.00	2026-12-04 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
2	3	1	2026-12-06	10:30:00	Follow-up: blood pressure review	CONFIRMED	800.00	2026-12-04 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
20	1	2	2026-12-08	11:00:00	Skin allergy follow-up	CONFIRMED	600.00	2026-12-06 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
13	1	2	2026-12-02	12:00:00	Acne consultation	CANCELLED	600.00	2026-11-30 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
7	2	2	2026-12-01	11:30:00	Itchy skin rash on both arms	COMPLETED	600.00	2026-11-29 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
8	3	3	2026-12-01	09:30:00	Persistent cough and cold	COMPLETED	700.00	2026-11-29 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
21	2	4	2026-12-07	14:30:00	Lower back pain	CONFIRMED	900.00	2026-12-05 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
9	4	4	2026-12-04	15:00:00	Right knee pain while walking	COMPLETED	900.00	2026-12-02 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
18	1	5	2026-11-11	09:20:00	Seasonal allergy - sneezing and runny nose	COMPLETED	400.00	2026-11-09 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
14	4	5	2026-11-30	11:00:00	Diabetes follow-up	COMPLETED	400.00	2026-11-28 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
11	6	5	2026-12-05	09:40:00	Sore throat	NO_SHOW	400.00	2026-12-03 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
6	1	5	2026-12-03	10:00:00	Fever, body ache and sore throat for 3 days	COMPLETED	400.00	2026-12-01 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
10	5	6	2026-12-04	10:30:00	Recurring migraine headaches	COMPLETED	1200.00	2026-12-02 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
12	2	7	2026-12-04	16:00:00	Routine heart check-up	COMPLETED	750.00	2026-12-02 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
23	5	8	2026-12-09	17:30:00	High fever since yesterday	CONFIRMED	350.00	2026-12-06 20:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
15	5	9	2026-12-01	11:00:00	Routine gynecology check-up	COMPLETED	800.00	2026-11-29 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
16	6	10	2026-12-03	12:30:00	Ear pain and blocked ear	COMPLETED	550.00	2026-12-01 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
17	3	11	2026-11-30	13:00:00	Hair fall	CANCELLED	500.00	2026-11-28 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
24	4	12	2026-12-10	10:30:00	Shoulder pain follow-up (booked before doctor went on leave)	CONFIRMED	850.00	2026-12-06 20:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
25	3	1	2026-10-26	10:00:00	Routine consultation	COMPLETED	800.00	2026-10-24 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
26	4	2	2026-10-24	11:00:00	Routine consultation	COMPLETED	600.00	2026-10-22 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
27	5	3	2026-10-24	09:00:00	Routine consultation	COMPLETED	700.00	2026-10-22 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
28	6	4	2026-10-23	14:00:00	Routine consultation	COMPLETED	900.00	2026-10-21 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
29	1	5	2026-10-22	09:00:00	Routine consultation	COMPLETED	400.00	2026-10-20 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
30	2	6	2026-10-21	10:00:00	Routine consultation	COMPLETED	1200.00	2026-10-19 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
31	3	7	2026-10-20	15:00:00	Routine consultation	COMPLETED	750.00	2026-10-18 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
32	4	8	2026-10-19	17:00:00	Routine consultation	COMPLETED	350.00	2026-10-17 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
33	5	9	2026-10-18	10:00:00	Routine consultation	COMPLETED	800.00	2026-10-16 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
34	6	10	2026-10-17	11:00:00	Routine consultation	COMPLETED	550.00	2026-10-15 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
35	1	11	2026-10-16	12:00:00	Routine consultation	COMPLETED	500.00	2026-10-14 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
36	2	12	2026-10-15	10:00:00	Routine consultation	COMPLETED	850.00	2026-10-13 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
37	4	1	2026-10-16	10:30:00	Follow-up visit	COMPLETED	800.00	2026-10-14 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
38	5	2	2026-10-15	11:30:00	Follow-up visit	COMPLETED	600.00	2026-10-13 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
39	6	3	2026-10-13	09:30:00	Follow-up visit	COMPLETED	700.00	2026-10-11 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
40	1	4	2026-10-13	14:30:00	Follow-up visit	COMPLETED	900.00	2026-10-11 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
41	2	5	2026-10-12	09:20:00	Follow-up visit	COMPLETED	400.00	2026-10-10 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
42	3	6	2026-10-11	10:30:00	Follow-up visit	COMPLETED	1200.00	2026-10-09 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
43	4	7	2026-10-10	15:30:00	Follow-up visit	COMPLETED	750.00	2026-10-08 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
44	5	8	2026-10-09	17:30:00	Follow-up visit	COMPLETED	350.00	2026-10-07 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
45	6	9	2026-10-07	10:30:00	Follow-up visit	COMPLETED	800.00	2026-10-05 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
46	1	10	2026-10-07	11:30:00	Follow-up visit	COMPLETED	550.00	2026-10-05 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
47	2	11	2026-10-05	12:30:00	Follow-up visit	COMPLETED	500.00	2026-10-03 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
48	3	12	2026-10-05	10:30:00	Follow-up visit	COMPLETED	850.00	2026-10-03 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
49	5	1	2026-10-06	11:00:00	Review of test reports	COMPLETED	800.00	2026-10-04 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
50	6	2	2026-10-05	12:00:00	Review of test reports	COMPLETED	600.00	2026-10-03 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
51	1	3	2026-10-04	10:00:00	Review of test reports	COMPLETED	700.00	2026-10-02 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
52	2	4	2026-10-03	15:00:00	Review of test reports	COMPLETED	900.00	2026-10-01 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
53	3	5	2026-10-02	09:40:00	Review of test reports	COMPLETED	400.00	2026-09-30 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
54	4	6	2026-10-01	11:00:00	Review of test reports	COMPLETED	1200.00	2026-09-29 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
55	5	7	2026-09-30	16:00:00	Review of test reports	COMPLETED	750.00	2026-09-28 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
56	6	8	2026-09-29	18:00:00	Review of test reports	COMPLETED	350.00	2026-09-27 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
57	1	9	2026-09-28	11:00:00	Review of test reports	COMPLETED	800.00	2026-09-26 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
58	2	10	2026-09-26	12:00:00	Review of test reports	COMPLETED	550.00	2026-09-24 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
59	3	11	2026-09-26	13:00:00	Review of test reports	COMPLETED	500.00	2026-09-24 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
60	4	12	2026-09-25	11:00:00	Review of test reports	COMPLETED	850.00	2026-09-23 09:15:00+05:30	2026-12-06 21:52:06.830209+05:30
\.


--
-- Data for Name: doctors; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.doctors (id, user_id, specialization, qualifications, experience_years, consultation_fee, rating, bio, start_time, end_time, slot_duration_minutes, weekly_off, is_available, created_at, updated_at) FROM stdin;
1	2	Cardiologist	MBBS, MD (Medicine), DM (Cardiology) - AIIMS Delhi	12	800.00	4.3	Interventional cardiologist focused on preventive heart care, hypertension and post-angioplasty follow-up.	10:00:00	14:00:00	30	\N	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
2	3	Dermatologist	MBBS, MD (Dermatology) - KEM Mumbai	8	600.00	4.0	Treats acne, eczema, allergies and hair fall with an evidence-based, minimal-medication approach.	11:00:00	17:00:00	30	0	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
3	4	Pediatrician	MBBS, MD (Pediatrics) - MAMC Delhi	10	700.00	4.7	Child specialist for newborn care, vaccinations, growth monitoring and childhood infections.	09:00:00	13:00:00	30	3	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
4	5	Orthopedic	MBBS, MS (Orthopaedics) - PGIMER Chandigarh	15	900.00	4.0	Joint pain, sports injuries, spine problems and fracture management. Special interest in knee care.	14:00:00	19:00:00	30	0	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
5	6	General Physician	MBBS, MD (Internal Medicine)	6	400.00	4.5	First point of contact for fever, infections, diabetes, BP and routine health check-ups.	09:00:00	17:00:00	20	0	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
6	7	Neurologist	MBBS, MD, DM (Neurology) - NIMHANS Bangalore	18	1200.00	4.8	Manages migraine, epilepsy, stroke recovery, nerve pain and memory disorders.	10:00:00	16:00:00	30	6	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
7	8	Cardiologist	MBBS, MD, DNB (Cardiology)	9	750.00	4.0	Evening cardiology clinic: ECG, echo reviews, cholesterol and heart-rhythm problems.	15:00:00	19:00:00	30	0	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
8	9	General Physician	MBBS, DNB (Family Medicine)	4	350.00	4.3	Evening clinic for working professionals - fever, cold, gastric issues and lifestyle diseases.	17:00:00	21:00:00	30	0	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
9	10	Gynecologist	MBBS, MS (Obstetrics & Gynaecology)	11	800.00	4.0	Women's health, pregnancy care, PCOS and menstrual disorders.	10:00:00	15:00:00	30	4	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
10	11	ENT Specialist	MBBS, MS (ENT)	7	550.00	4.7	Ear, nose and throat problems - sinusitis, ear infections, hearing loss and tonsils.	11:00:00	16:00:00	30	0	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
11	12	Dermatologist	MBBS, DDVL	5	500.00	4.0	Skin, hair and nail care, pigmentation and cosmetic dermatology.	12:00:00	18:00:00	30	2	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
12	13	Orthopedic	MBBS, D.Ortho	20	850.00	4.3	Senior orthopedic surgeon - arthritis, joint replacement and back pain. Currently on leave.	10:00:00	14:00:00	30	0	f	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
\.


--
-- Data for Name: lab_bookings; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.lab_bookings (id, patient_id, lab_test_id, ordered_by_doctor_id, prescription_id, booking_date, price, status, report_url, created_at, updated_at) FROM stdin;
1	1	2	1	1	2026-12-01	600.00	REPORT_READY	/uploads/reports/sample-lab-report.pdf	2026-11-30 21:52:06.830209+05:30	2026-12-02 21:52:06.830209+05:30
2	1	3	\N	\N	2026-12-09	500.00	BOOKED	\N	2026-12-05 21:52:06.830209+05:30	2026-12-05 21:52:06.830209+05:30
3	2	1	\N	\N	2026-12-05	350.00	SAMPLE_COLLECTED	\N	2026-12-04 21:52:06.830209+05:30	2026-12-05 21:52:06.830209+05:30
4	4	3	5	6	2026-12-01	500.00	REPORT_READY	/uploads/reports/sample-lab-report.pdf	2026-11-30 21:52:06.830209+05:30	2026-12-02 21:52:06.830209+05:30
5	5	5	\N	\N	2026-12-07	550.00	BOOKED	\N	2026-12-06 18:52:06.830209+05:30	2026-12-06 18:52:06.830209+05:30
6	3	1	3	4	2026-12-03	350.00	REPORT_READY	/uploads/reports/sample-lab-report.pdf	2026-12-02 21:52:06.830209+05:30	2026-12-04 21:52:06.830209+05:30
7	6	6	\N	\N	2026-12-04	1200.00	SAMPLE_COLLECTED	\N	2026-12-03 21:52:06.830209+05:30	2026-12-04 21:52:06.830209+05:30
8	2	4	\N	\N	2026-12-06	650.00	BOOKED	\N	2026-12-06 16:52:06.830209+05:30	2026-12-06 16:52:06.830209+05:30
\.


--
-- Data for Name: lab_tests; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.lab_tests (id, name, description, price, turnaround_hours, is_active, created_at) FROM stdin;
1	Complete Blood Count (CBC)	Haemoglobin, WBC, RBC and platelet count	350.00	24	t	2026-12-06 21:52:06.830209+05:30
2	Lipid Profile	Total cholesterol, HDL, LDL, triglycerides	600.00	24	t	2026-12-06 21:52:06.830209+05:30
3	HbA1c	Average blood sugar over the last 3 months	500.00	24	t	2026-12-06 21:52:06.830209+05:30
4	Liver Function Test (LFT)	Bilirubin, SGOT, SGPT, ALP, proteins	700.00	24	t	2026-12-06 21:52:06.830209+05:30
5	Thyroid Profile (T3, T4, TSH)	Thyroid hormone levels	550.00	24	t	2026-12-06 21:52:06.830209+05:30
6	Vitamin D (25-OH)	Vitamin D level in blood	1200.00	48	t	2026-12-06 21:52:06.830209+05:30
7	Kidney Function Test (KFT)	Urea, creatinine, uric acid, electrolytes	650.00	24	t	2026-12-06 21:52:06.830209+05:30
8	Urine Routine	Physical, chemical and microscopic urine exam	200.00	12	t	2026-12-06 21:52:06.830209+05:30
\.


--
-- Data for Name: medicines; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.medicines (id, name, category, description, price, stock, expiry_date, is_active, created_at, updated_at) FROM stdin;
1	Paracetamol 500mg	Tablet	Fever and mild pain relief	2.00	500	2028-05-29	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
2	Cetirizine 10mg	Tablet	Antihistamine for allergy, sneezing, itching	3.00	300	2028-01-30	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
3	Azithromycin 500mg	Tablet	Antibiotic for respiratory infections	25.00	60	2027-12-06	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
4	Vitamin C 500mg	Tablet	Immunity supplement	5.00	200	2028-07-28	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
5	Omeprazole 20mg	Capsule	Acidity and gastric reflux	6.00	150	2027-10-02	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
6	Amoxicillin 500mg	Capsule	Antibiotic (penicillin group)	9.00	80	2027-09-02	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
7	Ibuprofen 400mg	Tablet	Pain and inflammation	3.50	240	2028-03-30	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
8	Metformin 500mg	Tablet	Type 2 diabetes	2.50	400	2028-04-19	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
9	Amlodipine 5mg	Tablet	High blood pressure	4.00	180	2028-02-29	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
10	Atorvastatin 10mg	Tablet	Cholesterol control	8.00	8	2028-01-10	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
11	Pantoprazole 40mg	Tablet	Acidity, protects stomach with aspirin	7.00	0	2027-12-21	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
12	Cough Syrup 100ml	Syrup	Dextromethorphan cough suppressant	110.00	40	2027-06-24	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
13	ORS Sachet	Sachet	Oral rehydration salts	22.00	300	2028-11-05	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
14	Montelukast 10mg	Tablet	Allergic rhinitis and asthma	12.00	90	2027-11-01	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
15	Clopidogrel 75mg	Tablet	Blood thinner after heart procedures	9.50	6	2028-01-20	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
16	Calcium + Vitamin D3	Tablet	Bone health supplement	6.00	160	2028-06-18	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
17	Diclofenac Gel 30g	Gel	Topical pain relief for joints and muscles	95.00	35	2027-08-13	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
18	Levocetirizine 5mg	Tablet	Antihistamine for allergies	4.50	70	2026-11-16	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
19	Aspirin 75mg	Tablet	Low-dose blood thinner for heart patients	1.50	350	2028-05-09	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
20	Insulin Glargine Pen	Injection	Long-acting insulin, keep refrigerated	780.00	12	2027-05-05	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
21	Calamine Lotion 100ml	Lotion	Soothes itching and skin rashes	120.00	30	2028-07-28	t	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
\.


--
-- Data for Name: order_items; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.order_items (id, order_id, medicine_id, quantity, unit_price) FROM stdin;
1	1	1	9	2.00
2	1	2	5	3.00
3	1	13	6	22.00
4	2	2	7	3.00
5	2	21	1	120.00
6	3	8	60	2.50
7	3	16	30	6.00
8	4	4	30	5.00
9	4	13	4	22.00
10	5	12	1	110.00
11	5	1	6	2.00
12	5	6	10	9.00
13	6	7	10	3.50
\.


--
-- Data for Name: orders; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.orders (id, patient_id, prescription_id, total_amount, status, created_at, updated_at) FROM stdin;
1	1	2	165.00	DELIVERED	2026-12-03 21:52:06.830209+05:30	2026-12-04 03:52:06.830209+05:30
2	2	3	141.00	PENDING	2026-12-05 21:52:06.830209+05:30	2026-12-05 21:52:06.830209+05:30
3	4	6	330.00	DELIVERED	2026-12-01 21:52:06.830209+05:30	2026-12-02 01:52:06.830209+05:30
4	5	\N	238.00	PENDING	2026-12-06 19:52:06.830209+05:30	2026-12-06 19:52:06.830209+05:30
5	3	4	212.00	DELIVERED	2026-12-03 21:52:06.830209+05:30	2026-12-04 01:52:06.830209+05:30
6	6	\N	35.00	CANCELLED	2026-12-04 21:52:06.830209+05:30	2026-12-04 22:52:06.830209+05:30
\.


--
-- Data for Name: patients; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.patients (id, user_id, date_of_birth, gender, blood_group, address, allergies, emergency_contact, created_at, updated_at) FROM stdin;
1	14	1996-04-12	FEMALE	O+	B-42, Sector 62, Noida, Uttar Pradesh	Penicillin	9811111111	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
2	15	1988-09-03	MALE	B+	17, Lajpat Nagar II, New Delhi	\N	9811111112	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
3	16	1992-01-25	FEMALE	A+	C-9, Indirapuram, Ghaziabad, Uttar Pradesh	Dust	9811111113	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
4	17	1975-11-30	MALE	AB+	221, Raj Nagar Extension, Ghaziabad	\N	9811111114	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
5	18	2000-07-08	FEMALE	O-	Flat 504, Gaur City 2, Greater Noida West	Sulfa drugs	9811111115	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
6	19	1985-03-17	MALE	B-	12, Vaishali Sector 4, Ghaziabad	\N	9811111116	2026-12-06 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
\.


--
-- Data for Name: prescription_items; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.prescription_items (id, prescription_id, medicine_id, dose, frequency, duration, quantity, instructions) FROM stdin;
1	1	19	75 mg	0-0-1	30 days	30	After dinner
2	1	10	10 mg	0-0-1	30 days	30	After dinner
3	1	11	40 mg	1-0-0	14 days	14	Before breakfast
4	2	1	500 mg	1-1-1	3 days	9	After food
5	2	2	10 mg	0-0-1	5 days	5	At bedtime
6	2	13	1 sachet	Twice a day	3 days	6	Dissolve in 1 litre of water
7	3	2	10 mg	0-0-1	7 days	7	At bedtime
8	3	21	Apply	Twice a day	7 days	1	Apply thin layer on rash
9	4	12	5 ml	1-1-1	5 days	1	After food
10	4	1	500 mg	1-0-1	3 days	6	Only if fever
11	4	6	500 mg	1-0-1	5 days	10	Complete the full course
12	5	7	400 mg	When needed	5 days	10	After food, max 2 per day
13	5	5	20 mg	1-0-0	5 days	5	Before breakfast
14	6	8	500 mg	1-0-1	30 days	60	After meals
15	6	16	1 tablet	0-1-0	30 days	30	After lunch
\.


--
-- Data for Name: prescriptions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.prescriptions (id, appointment_id, doctor_id, patient_id, notes, created_at, updated_at) FROM stdin;
1	5	1	1	Suspected stable angina. Low-salt diet, avoid heavy exertion. Lipid profile advised. Review after 2 weeks.	2026-11-30 11:20:00+05:30	2026-12-06 21:52:06.830209+05:30
3	7	2	2	Contact dermatitis. Avoid harsh soaps and detergents. Use cotton clothes.	2026-12-01 11:50:00+05:30	2026-12-06 21:52:06.830209+05:30
4	8	3	3	Upper respiratory tract infection. Steam inhalation twice daily.	2026-12-01 09:50:00+05:30	2026-12-06 21:52:06.830209+05:30
6	14	5	4	Type 2 diabetes, sugar under control. Continue diet and 30-minute daily walk. HbA1c after 3 months.	2026-11-30 11:20:00+05:30	2026-12-06 21:52:06.830209+05:30
2	6	5	1	Viral fever. Plenty of fluids and rest. Come back if fever lasts more than 3 days.	2026-12-03 10:20:00+05:30	2026-12-06 21:52:06.830209+05:30
5	10	6	5	Migraine without aura. Maintain regular sleep, avoid skipping meals and screen time late at night.	2026-12-04 10:50:00+05:30	2026-12-06 21:52:06.830209+05:30
\.


--
-- Data for Name: reviews; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.reviews (id, appointment_id, doctor_id, patient_id, rating, comment, created_at) FROM stdin;
1	7	2	2	4	Explained the cause of the rash clearly. Rash is gone now.	2026-12-02 00:00:00+05:30
2	18	5	1	5	Very caring doctor, listened to everything.	2026-11-12 00:00:00+05:30
3	14	5	4	4	Calm and patient, gave practical diet advice.	2026-12-01 00:00:00+05:30
4	6	5	1	5	Quick diagnosis and the medicines worked within two days.	2026-12-04 00:00:00+05:30
5	10	6	5	5	Very thorough. Finally understood what triggers my migraines.	2026-12-05 00:00:00+05:30
6	12	7	2	4	Good doctor, a bit of waiting time at the clinic.	2026-12-05 00:00:00+05:30
7	25	1	3	4	Doctor was friendly and explained the treatment well.	2026-10-27 00:00:00+05:30
8	26	2	4	4	Good experience overall, clinic was clean.	2026-10-25 00:00:00+05:30
9	27	3	5	5	Helpful, but the appointment started 20 minutes late.	2026-10-25 00:00:00+05:30
10	28	4	6	3	Prescribed only what was needed. Felt better in a week.	2026-10-24 00:00:00+05:30
11	29	5	1	4	Very professional and on time.	2026-10-23 00:00:00+05:30
12	30	6	2	5	Excellent consultation, very knowledgeable.	2026-10-22 00:00:00+05:30
13	31	7	3	5	Doctor was friendly and explained the treatment well.	2026-10-21 00:00:00+05:30
14	32	8	4	4	Good experience overall, clinic was clean.	2026-10-20 00:00:00+05:30
15	33	9	5	4	Helpful, but the appointment started 20 minutes late.	2026-10-19 00:00:00+05:30
16	34	10	6	5	Prescribed only what was needed. Felt better in a week.	2026-10-18 00:00:00+05:30
17	35	11	1	3	Very professional and on time.	2026-10-17 00:00:00+05:30
18	36	12	2	4	Excellent consultation, very knowledgeable.	2026-10-16 00:00:00+05:30
19	37	1	4	5	Doctor was friendly and explained the treatment well.	2026-10-17 00:00:00+05:30
20	38	2	5	3	Good experience overall, clinic was clean.	2026-10-16 00:00:00+05:30
21	39	3	6	4	Helpful, but the appointment started 20 minutes late.	2026-10-14 00:00:00+05:30
22	40	4	1	5	Prescribed only what was needed. Felt better in a week.	2026-10-14 00:00:00+05:30
23	41	5	2	5	Very professional and on time.	2026-10-13 00:00:00+05:30
24	42	6	3	4	Excellent consultation, very knowledgeable.	2026-10-12 00:00:00+05:30
25	43	7	4	4	Doctor was friendly and explained the treatment well.	2026-10-11 00:00:00+05:30
26	44	8	5	5	Good experience overall, clinic was clean.	2026-10-10 00:00:00+05:30
27	45	9	6	3	Helpful, but the appointment started 20 minutes late.	2026-10-08 00:00:00+05:30
28	46	10	1	4	Prescribed only what was needed. Felt better in a week.	2026-10-08 00:00:00+05:30
29	47	11	2	5	Very professional and on time.	2026-10-06 00:00:00+05:30
30	48	12	3	5	Excellent consultation, very knowledgeable.	2026-10-06 00:00:00+05:30
31	49	1	5	4	Doctor was friendly and explained the treatment well.	2026-10-07 00:00:00+05:30
32	50	2	6	5	Good experience overall, clinic was clean.	2026-10-06 00:00:00+05:30
33	51	3	1	5	Helpful, but the appointment started 20 minutes late.	2026-10-05 00:00:00+05:30
34	52	4	2	4	Prescribed only what was needed. Felt better in a week.	2026-10-04 00:00:00+05:30
35	53	5	3	4	Very professional and on time.	2026-10-03 00:00:00+05:30
36	54	6	4	5	Excellent consultation, very knowledgeable.	2026-10-02 00:00:00+05:30
37	55	7	5	3	Doctor was friendly and explained the treatment well.	2026-10-01 00:00:00+05:30
38	56	8	6	4	Good experience overall, clinic was clean.	2026-09-30 00:00:00+05:30
39	57	9	1	5	Helpful, but the appointment started 20 minutes late.	2026-09-29 00:00:00+05:30
40	58	10	2	5	Prescribed only what was needed. Felt better in a week.	2026-09-27 00:00:00+05:30
41	59	11	3	4	Very professional and on time.	2026-09-27 00:00:00+05:30
42	60	12	4	4	Excellent consultation, very knowledgeable.	2026-09-26 00:00:00+05:30
\.


--
-- Data for Name: symptom_mappings; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.symptom_mappings (id, keyword, specialization) FROM stdin;
1	fever	General Physician
2	cold	General Physician
3	cough	General Physician
4	flu	General Physician
5	body ache	General Physician
6	fatigue	General Physician
7	weakness	General Physician
8	diabetes	General Physician
9	sugar	General Physician
10	infection	General Physician
11	vomiting	General Physician
12	diarrhea	General Physician
13	acidity	General Physician
14	stomach pain	General Physician
15	typhoid	General Physician
16	dengue	General Physician
17	viral	General Physician
18	chest pain	Cardiologist
19	heart	Cardiologist
20	palpitations	Cardiologist
21	blood pressure	Cardiologist
22	bp	Cardiologist
23	hypertension	Cardiologist
24	cholesterol	Cardiologist
25	breathlessness	Cardiologist
26	ecg	Cardiologist
27	skin	Dermatologist
28	rash	Dermatologist
29	acne	Dermatologist
30	pimples	Dermatologist
31	itching	Dermatologist
32	hair fall	Dermatologist
33	eczema	Dermatologist
34	allergy	Dermatologist
35	dandruff	Dermatologist
36	pigmentation	Dermatologist
37	child	Pediatrician
38	baby	Pediatrician
39	infant	Pediatrician
40	kid	Pediatrician
41	vaccination	Pediatrician
42	newborn	Pediatrician
43	bone	Orthopedic
44	joint pain	Orthopedic
45	knee pain	Orthopedic
46	back pain	Orthopedic
47	fracture	Orthopedic
48	shoulder pain	Orthopedic
49	sprain	Orthopedic
50	arthritis	Orthopedic
51	neck pain	Orthopedic
52	migraine	Neurologist
53	headache	Neurologist
54	seizure	Neurologist
55	numbness	Neurologist
56	dizziness	Neurologist
57	memory loss	Neurologist
58	stroke	Neurologist
59	nerve pain	Neurologist
60	pregnancy	Gynecologist
61	periods	Gynecologist
62	pcos	Gynecologist
63	menstrual	Gynecologist
64	women health	Gynecologist
65	ear pain	ENT Specialist
66	throat	ENT Specialist
67	sore throat	ENT Specialist
68	sinus	ENT Specialist
69	nose	ENT Specialist
70	hearing	ENT Specialist
71	tonsils	ENT Specialist
72	blocked ear	ENT Specialist
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.users (id, name, email, password_hash, phone, role, is_active, token_version, created_at, updated_at) FROM stdin;
1	Hospital Admin	admin@medicare.in	$2b$10$qICwLTAShrpmFIEumNdp2OF4FaSfguAHQTBAROunlUkotuVcuuLyi	9810000001	ADMIN	t	0	2026-08-08 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
2	Dr. Arjun Rao	dr.rao@medicare.in	$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6	9810000002	DOCTOR	t	0	2026-08-28 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
3	Dr. Neha Kapoor	dr.kapoor@medicare.in	$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6	9810000003	DOCTOR	t	0	2026-08-30 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
4	Dr. Sameer Khan	dr.khan@medicare.in	$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6	9810000004	DOCTOR	t	0	2026-09-01 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
5	Dr. Vikram Singh	dr.vikram@medicare.in	$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6	9810000005	DOCTOR	t	0	2026-09-02 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
6	Dr. Anjali Mehta	dr.mehta@medicare.in	$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6	9810000006	DOCTOR	t	0	2026-09-03 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
7	Dr. Rohan Verma	dr.verma@medicare.in	$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6	9810000007	DOCTOR	t	0	2026-09-05 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
8	Dr. Meera Iyer	dr.iyer@medicare.in	$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6	9810000008	DOCTOR	t	0	2026-09-07 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
9	Dr. Karan Malhotra	dr.malhotra@medicare.in	$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6	9810000009	DOCTOR	t	0	2026-09-09 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
10	Dr. Pooja Sharma	dr.pooja@medicare.in	$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6	9810000010	DOCTOR	t	0	2026-09-12 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
11	Dr. Aditya Joshi	dr.joshi@medicare.in	$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6	9810000011	DOCTOR	t	0	2026-09-17 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
12	Dr. Farah Siddiqui	dr.siddiqui@medicare.in	$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6	9810000012	DOCTOR	t	0	2026-09-22 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
13	Dr. Rajesh Gupta	dr.gupta@medicare.in	$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6	9810000013	DOCTOR	t	0	2026-09-27 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
14	Priya Sharma	priya@medicare.in	$2b$10$dVJH81rc88/fwvFGa2h7EuBPLIqYA/8sjwWuhOocM9fqougyw7Fp2	9876543210	PATIENT	t	0	2026-10-22 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
15	Rahul Verma	rahul@medicare.in	$2b$10$dVJH81rc88/fwvFGa2h7EuBPLIqYA/8sjwWuhOocM9fqougyw7Fp2	9876543211	PATIENT	t	0	2026-10-27 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
16	Ananya Gupta	ananya@medicare.in	$2b$10$dVJH81rc88/fwvFGa2h7EuBPLIqYA/8sjwWuhOocM9fqougyw7Fp2	9876543212	PATIENT	t	0	2026-11-16 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
17	Mohit Kumar	mohit@medicare.in	$2b$10$dVJH81rc88/fwvFGa2h7EuBPLIqYA/8sjwWuhOocM9fqougyw7Fp2	9876543213	PATIENT	t	0	2026-11-24 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
18	Sneha Patel	sneha@medicare.in	$2b$10$dVJH81rc88/fwvFGa2h7EuBPLIqYA/8sjwWuhOocM9fqougyw7Fp2	9876543214	PATIENT	t	0	2026-11-30 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
19	Vikas Nair	vikas@medicare.in	$2b$10$dVJH81rc88/fwvFGa2h7EuBPLIqYA/8sjwWuhOocM9fqougyw7Fp2	9876543215	PATIENT	t	0	2026-12-04 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
20	Ramesh Yadav	pharma@medicare.in	$2b$10$iIgPamrM77RFCZaHdwCrwOyLb2MMvSbWN2t6zizdDRTx8WIsqueRO	9810000020	PHARMACIST	t	0	2026-08-18 21:52:06.830209+05:30	2026-12-06 21:52:06.830209+05:30
\.


--
-- Name: appointments_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.appointments_id_seq', 60, true);


--
-- Name: doctors_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.doctors_id_seq', 12, true);


--
-- Name: lab_bookings_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.lab_bookings_id_seq', 8, true);


--
-- Name: lab_tests_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.lab_tests_id_seq', 8, true);


--
-- Name: medicines_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.medicines_id_seq', 21, true);


--
-- Name: order_items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.order_items_id_seq', 13, true);


--
-- Name: orders_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.orders_id_seq', 6, true);


--
-- Name: patients_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.patients_id_seq', 6, true);


--
-- Name: prescription_items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.prescription_items_id_seq', 15, true);


--
-- Name: prescriptions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.prescriptions_id_seq', 6, true);


--
-- Name: reviews_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.reviews_id_seq', 42, true);


--
-- Name: symptom_mappings_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.symptom_mappings_id_seq', 72, true);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.users_id_seq', 20, true);


--
-- Name: appointments appointments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_pkey PRIMARY KEY (id);


--
-- Name: doctors doctors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctors
    ADD CONSTRAINT doctors_pkey PRIMARY KEY (id);


--
-- Name: doctors doctors_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctors
    ADD CONSTRAINT doctors_user_id_key UNIQUE (user_id);


--
-- Name: lab_bookings lab_bookings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_bookings
    ADD CONSTRAINT lab_bookings_pkey PRIMARY KEY (id);


--
-- Name: lab_tests lab_tests_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_tests
    ADD CONSTRAINT lab_tests_name_key UNIQUE (name);


--
-- Name: lab_tests lab_tests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_tests
    ADD CONSTRAINT lab_tests_pkey PRIMARY KEY (id);


--
-- Name: medicines medicines_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medicines
    ADD CONSTRAINT medicines_pkey PRIMARY KEY (id);


--
-- Name: order_items order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_pkey PRIMARY KEY (id);


--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);


--
-- Name: patients patients_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_pkey PRIMARY KEY (id);


--
-- Name: patients patients_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_user_id_key UNIQUE (user_id);


--
-- Name: prescription_items prescription_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription_items
    ADD CONSTRAINT prescription_items_pkey PRIMARY KEY (id);


--
-- Name: prescriptions prescriptions_appointment_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_appointment_id_key UNIQUE (appointment_id);


--
-- Name: prescriptions prescriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_pkey PRIMARY KEY (id);


--
-- Name: reviews reviews_appointment_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_appointment_id_key UNIQUE (appointment_id);


--
-- Name: reviews reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_pkey PRIMARY KEY (id);


--
-- Name: symptom_mappings symptom_mappings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.symptom_mappings
    ADD CONSTRAINT symptom_mappings_pkey PRIMARY KEY (id);


--
-- Name: appointments uq_appointments_id_doctor_patient; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT uq_appointments_id_doctor_patient UNIQUE (id, doctor_id, patient_id);


--
-- Name: order_items uq_order_items_medicine; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT uq_order_items_medicine UNIQUE (order_id, medicine_id);


--
-- Name: prescription_items uq_prescription_items_medicine; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription_items
    ADD CONSTRAINT uq_prescription_items_medicine UNIQUE (prescription_id, medicine_id);


--
-- Name: symptom_mappings uq_symptom_mappings; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.symptom_mappings
    ADD CONSTRAINT uq_symptom_mappings UNIQUE (keyword, specialization);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: idx_appointments_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_date ON public.appointments USING btree (appointment_date);


--
-- Name: idx_appointments_doctor_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_doctor_date ON public.appointments USING btree (doctor_id, appointment_date);


--
-- Name: idx_appointments_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_patient ON public.appointments USING btree (patient_id, appointment_date);


--
-- Name: idx_doctors_specialization; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_doctors_specialization ON public.doctors USING btree (specialization);


--
-- Name: idx_lab_bookings_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lab_bookings_patient ON public.lab_bookings USING btree (patient_id);


--
-- Name: idx_lab_bookings_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_lab_bookings_status ON public.lab_bookings USING btree (status);


--
-- Name: idx_medicines_name_lower; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medicines_name_lower ON public.medicines USING btree (lower((name)::text));


--
-- Name: idx_medicines_stock; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_medicines_stock ON public.medicines USING btree (stock);


--
-- Name: idx_orders_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_created ON public.orders USING btree (created_at);


--
-- Name: idx_orders_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_patient ON public.orders USING btree (patient_id);


--
-- Name: idx_orders_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_status ON public.orders USING btree (status);


--
-- Name: idx_prescriptions_doctor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescriptions_doctor ON public.prescriptions USING btree (doctor_id);


--
-- Name: idx_prescriptions_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescriptions_patient ON public.prescriptions USING btree (patient_id);


--
-- Name: idx_reviews_doctor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reviews_doctor ON public.reviews USING btree (doctor_id);


--
-- Name: idx_users_role; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_role ON public.users USING btree (role);


--
-- Name: uq_appointments_doctor_slot; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_appointments_doctor_slot ON public.appointments USING btree (doctor_id, appointment_date, slot_time) WHERE (status <> 'CANCELLED'::public.appointment_status);


--
-- Name: uq_appointments_patient_slot; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_appointments_patient_slot ON public.appointments USING btree (patient_id, appointment_date, slot_time) WHERE (status <> 'CANCELLED'::public.appointment_status);


--
-- Name: uq_medicines_active_name; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_medicines_active_name ON public.medicines USING btree (lower((name)::text)) WHERE is_active;


--
-- Name: uq_users_email_lower; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_users_email_lower ON public.users USING btree (lower((email)::text));


--
-- Name: appointments trg_appointments_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_appointments_updated BEFORE UPDATE ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: doctors trg_doctors_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_doctors_updated BEFORE UPDATE ON public.doctors FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: lab_bookings trg_lab_bookings_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_lab_bookings_updated BEFORE UPDATE ON public.lab_bookings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: medicines trg_medicines_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_medicines_updated BEFORE UPDATE ON public.medicines FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: orders trg_orders_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_orders_updated BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: patients trg_patients_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_patients_updated BEFORE UPDATE ON public.patients FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: prescriptions trg_prescriptions_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_prescriptions_updated BEFORE UPDATE ON public.prescriptions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: users trg_users_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_users_updated BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: appointments appointments_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.doctors(id);


--
-- Name: appointments appointments_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: doctors doctors_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doctors
    ADD CONSTRAINT doctors_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: prescriptions fk_prescriptions_appointment; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT fk_prescriptions_appointment FOREIGN KEY (appointment_id, doctor_id, patient_id) REFERENCES public.appointments(id, doctor_id, patient_id);


--
-- Name: reviews fk_reviews_appointment; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT fk_reviews_appointment FOREIGN KEY (appointment_id, doctor_id, patient_id) REFERENCES public.appointments(id, doctor_id, patient_id);


--
-- Name: lab_bookings lab_bookings_lab_test_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_bookings
    ADD CONSTRAINT lab_bookings_lab_test_id_fkey FOREIGN KEY (lab_test_id) REFERENCES public.lab_tests(id);


--
-- Name: lab_bookings lab_bookings_ordered_by_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_bookings
    ADD CONSTRAINT lab_bookings_ordered_by_doctor_id_fkey FOREIGN KEY (ordered_by_doctor_id) REFERENCES public.doctors(id);


--
-- Name: lab_bookings lab_bookings_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_bookings
    ADD CONSTRAINT lab_bookings_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: lab_bookings lab_bookings_prescription_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_bookings
    ADD CONSTRAINT lab_bookings_prescription_id_fkey FOREIGN KEY (prescription_id) REFERENCES public.prescriptions(id);


--
-- Name: order_items order_items_medicine_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_medicine_id_fkey FOREIGN KEY (medicine_id) REFERENCES public.medicines(id);


--
-- Name: order_items order_items_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;


--
-- Name: orders orders_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: orders orders_prescription_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_prescription_id_fkey FOREIGN KEY (prescription_id) REFERENCES public.prescriptions(id);


--
-- Name: patients patients_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patients
    ADD CONSTRAINT patients_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: prescription_items prescription_items_medicine_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription_items
    ADD CONSTRAINT prescription_items_medicine_id_fkey FOREIGN KEY (medicine_id) REFERENCES public.medicines(id);


--
-- Name: prescription_items prescription_items_prescription_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription_items
    ADD CONSTRAINT prescription_items_prescription_id_fkey FOREIGN KEY (prescription_id) REFERENCES public.prescriptions(id) ON DELETE CASCADE;


--
-- Name: prescriptions prescriptions_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.doctors(id);


--
-- Name: prescriptions prescriptions_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescriptions
    ADD CONSTRAINT prescriptions_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- Name: reviews reviews_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.doctors(id);


--
-- Name: reviews reviews_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.patients(id);


--
-- PostgreSQL database dump complete
--


