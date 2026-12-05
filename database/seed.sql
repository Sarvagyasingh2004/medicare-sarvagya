-- =====================================================================
-- MediCare - seed data (PostgreSQL)
--
-- Run AFTER schema.sql:
--   psql -d medicare -f database/schema.sql
--   psql -d medicare -f database/seed.sql
-- or simply:   cd backend && npm run db:reset
--
-- All dates are RELATIVE TO TODAY (CURRENT_DATE), so whenever you reset the
-- database, Dr. Rao has patients in "Today's Queue", the admin chart has
-- appointments in the last 7 days, and upcoming appointments are in the future.
--
-- Demo logins (all doctors share the same password):
--   Admin       admin@medicare.in    / admin123
--   Doctor      dr.rao@medicare.in   / doctor123
--   Patient     priya@medicare.in    / patient123
--   Pharmacist  pharma@medicare.in   / pharma123
--
-- Built-in edge cases for the demo video:
--   * Pantoprazole 40mg is OUT OF STOCK (0) and is in Priya's prescription #1
--   * Atorvastatin 10mg has only 8 left, Priya's Rx #1 asks for 30 -> "Only 8 left in stock"
--   * Levocetirizine 5mg is EXPIRED -> cannot be ordered (R8)
--   * Dr. Rajesh Gupta is deactivated (is_available = false) but still has one
--     upcoming booking -> "doctor deactivated after booking" (R9 edge case)
--   * Priya is allergic to Penicillin (shown to the doctor)
-- =====================================================================

BEGIN;

-- Start from empty tables and reset all id counters to 1
TRUNCATE symptom_mappings, reviews, lab_bookings, lab_tests, order_items, orders,
         prescription_items, prescriptions, medicines, appointments,
         patients, doctors, users
RESTART IDENTITY CASCADE;

-- ---------------------------------------------------------------------
-- 1. USERS  (passwords are bcrypt hashes, cost 10)
--    admin123   -> $2b$10$qICw...   doctor123 -> $2b$10$t8tN...
--    patient123 -> $2b$10$dVJH...   pharma123 -> $2b$10$iIgP...
-- ---------------------------------------------------------------------
INSERT INTO users (id, name, email, password_hash, phone, role, is_active, created_at) VALUES
-- Admin
( 1, 'Hospital Admin',        'admin@medicare.in',       '$2b$10$qICwLTAShrpmFIEumNdp2OF4FaSfguAHQTBAROunlUkotuVcuuLyi', '9810000001', 'ADMIN',      TRUE,  NOW() - INTERVAL '120 days'),
-- Doctors (user ids 2-13)
( 2, 'Dr. Arjun Rao',         'dr.rao@medicare.in',      '$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6', '9810000002', 'DOCTOR',     TRUE,  NOW() - INTERVAL '100 days'),
( 3, 'Dr. Neha Kapoor',       'dr.kapoor@medicare.in',   '$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6', '9810000003', 'DOCTOR',     TRUE,  NOW() - INTERVAL '98 days'),
( 4, 'Dr. Sameer Khan',       'dr.khan@medicare.in',     '$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6', '9810000004', 'DOCTOR',     TRUE,  NOW() - INTERVAL '96 days'),
( 5, 'Dr. Vikram Singh',      'dr.vikram@medicare.in',   '$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6', '9810000005', 'DOCTOR',     TRUE,  NOW() - INTERVAL '95 days'),
( 6, 'Dr. Anjali Mehta',      'dr.mehta@medicare.in',    '$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6', '9810000006', 'DOCTOR',     TRUE,  NOW() - INTERVAL '94 days'),
( 7, 'Dr. Rohan Verma',       'dr.verma@medicare.in',    '$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6', '9810000007', 'DOCTOR',     TRUE,  NOW() - INTERVAL '92 days'),
( 8, 'Dr. Meera Iyer',        'dr.iyer@medicare.in',     '$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6', '9810000008', 'DOCTOR',     TRUE,  NOW() - INTERVAL '90 days'),
( 9, 'Dr. Karan Malhotra',    'dr.malhotra@medicare.in', '$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6', '9810000009', 'DOCTOR',     TRUE,  NOW() - INTERVAL '88 days'),
(10, 'Dr. Pooja Sharma',      'dr.pooja@medicare.in',    '$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6', '9810000010', 'DOCTOR',     TRUE,  NOW() - INTERVAL '85 days'),
(11, 'Dr. Aditya Joshi',      'dr.joshi@medicare.in',    '$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6', '9810000011', 'DOCTOR',     TRUE,  NOW() - INTERVAL '80 days'),
(12, 'Dr. Farah Siddiqui',    'dr.siddiqui@medicare.in', '$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6', '9810000012', 'DOCTOR',     TRUE,  NOW() - INTERVAL '75 days'),
(13, 'Dr. Rajesh Gupta',      'dr.gupta@medicare.in',    '$2b$10$t8tNi4D9oNA7RLYGmPfbSOjzrcOeMrmM0cOLBx0imwejI/oM1MFf6', '9810000013', 'DOCTOR',     TRUE,  NOW() - INTERVAL '70 days'),
-- Patients (user ids 14-19)
(14, 'Priya Sharma',          'priya@medicare.in',       '$2b$10$dVJH81rc88/fwvFGa2h7EuBPLIqYA/8sjwWuhOocM9fqougyw7Fp2', '9876543210', 'PATIENT',    TRUE,  NOW() - INTERVAL '45 days'),
(15, 'Rahul Verma',           'rahul@medicare.in',       '$2b$10$dVJH81rc88/fwvFGa2h7EuBPLIqYA/8sjwWuhOocM9fqougyw7Fp2', '9876543211', 'PATIENT',    TRUE,  NOW() - INTERVAL '40 days'),
(16, 'Ananya Gupta',          'ananya@medicare.in',      '$2b$10$dVJH81rc88/fwvFGa2h7EuBPLIqYA/8sjwWuhOocM9fqougyw7Fp2', '9876543212', 'PATIENT',    TRUE,  NOW() - INTERVAL '20 days'),
(17, 'Mohit Kumar',           'mohit@medicare.in',       '$2b$10$dVJH81rc88/fwvFGa2h7EuBPLIqYA/8sjwWuhOocM9fqougyw7Fp2', '9876543213', 'PATIENT',    TRUE,  NOW() - INTERVAL '12 days'),
(18, 'Sneha Patel',           'sneha@medicare.in',       '$2b$10$dVJH81rc88/fwvFGa2h7EuBPLIqYA/8sjwWuhOocM9fqougyw7Fp2', '9876543214', 'PATIENT',    TRUE,  NOW() - INTERVAL '6 days'),
(19, 'Vikas Nair',            'vikas@medicare.in',       '$2b$10$dVJH81rc88/fwvFGa2h7EuBPLIqYA/8sjwWuhOocM9fqougyw7Fp2', '9876543215', 'PATIENT',    TRUE,  NOW() - INTERVAL '2 days'),
-- Pharmacist
(20, 'Ramesh Yadav',          'pharma@medicare.in',      '$2b$10$iIgPamrM77RFCZaHdwCrwOyLb2MMvSbWN2t6zizdDRTx8WIsqueRO', '9810000020', 'PHARMACIST', TRUE,  NOW() - INTERVAL '110 days');

-- ---------------------------------------------------------------------
-- 2. DOCTORS  (weekly_off: 0=Sun 1=Mon ... 6=Sat, NULL = works all days)
-- ---------------------------------------------------------------------
INSERT INTO doctors (id, user_id, specialization, qualifications, experience_years, consultation_fee,
                     bio, start_time, end_time, slot_duration_minutes, weekly_off, is_available) VALUES
( 1,  2, 'Cardiologist',      'MBBS, MD (Medicine), DM (Cardiology) - AIIMS Delhi', 12,  800,
  'Interventional cardiologist focused on preventive heart care, hypertension and post-angioplasty follow-up.',
  '10:00', '14:00', 30, NULL, TRUE),
( 2,  3, 'Dermatologist',     'MBBS, MD (Dermatology) - KEM Mumbai',               8,  600,
  'Treats acne, eczema, allergies and hair fall with an evidence-based, minimal-medication approach.',
  '11:00', '17:00', 30, 0, TRUE),
( 3,  4, 'Pediatrician',      'MBBS, MD (Pediatrics) - MAMC Delhi',               10,  700,
  'Child specialist for newborn care, vaccinations, growth monitoring and childhood infections.',
  '09:00', '13:00', 30, 3, TRUE),
( 4,  5, 'Orthopedic',        'MBBS, MS (Orthopaedics) - PGIMER Chandigarh',      15,  900,
  'Joint pain, sports injuries, spine problems and fracture management. Special interest in knee care.',
  '14:00', '19:00', 30, 0, TRUE),
( 5,  6, 'General Physician', 'MBBS, MD (Internal Medicine)',                      6,  400,
  'First point of contact for fever, infections, diabetes, BP and routine health check-ups.',
  '09:00', '17:00', 20, 0, TRUE),
( 6,  7, 'Neurologist',       'MBBS, MD, DM (Neurology) - NIMHANS Bangalore',     18, 1200,
  'Manages migraine, epilepsy, stroke recovery, nerve pain and memory disorders.',
  '10:00', '16:00', 30, 6, TRUE),
( 7,  8, 'Cardiologist',      'MBBS, MD, DNB (Cardiology)',                        9,  750,
  'Evening cardiology clinic: ECG, echo reviews, cholesterol and heart-rhythm problems.',
  '15:00', '19:00', 30, 0, TRUE),
( 8,  9, 'General Physician', 'MBBS, DNB (Family Medicine)',                       4,  350,
  'Evening clinic for working professionals - fever, cold, gastric issues and lifestyle diseases.',
  '17:00', '21:00', 30, 0, TRUE),
( 9, 10, 'Gynecologist',      'MBBS, MS (Obstetrics & Gynaecology)',              11,  800,
  'Women''s health, pregnancy care, PCOS and menstrual disorders.',
  '10:00', '15:00', 30, 4, TRUE),
(10, 11, 'ENT Specialist',    'MBBS, MS (ENT)',                                    7,  550,
  'Ear, nose and throat problems - sinusitis, ear infections, hearing loss and tonsils.',
  '11:00', '16:00', 30, 0, TRUE),
(11, 12, 'Dermatologist',     'MBBS, DDVL',                                        5,  500,
  'Skin, hair and nail care, pigmentation and cosmetic dermatology.',
  '12:00', '18:00', 30, 2, TRUE),
(12, 13, 'Orthopedic',        'MBBS, D.Ortho',                                    20,  850,
  'Senior orthopedic surgeon - arthritis, joint replacement and back pain. Currently on leave.',
  '10:00', '14:00', 30, 0, FALSE);   -- deactivated: hidden from search (R9)

-- ---------------------------------------------------------------------
-- 3. PATIENTS
-- ---------------------------------------------------------------------
INSERT INTO patients (id, user_id, date_of_birth, gender, blood_group, address, allergies, emergency_contact) VALUES
(1, 14, '1996-04-12', 'FEMALE', 'O+',  'B-42, Sector 62, Noida, Uttar Pradesh',        'Penicillin',  '9811111111'),
(2, 15, '1988-09-03', 'MALE',   'B+',  '17, Lajpat Nagar II, New Delhi',               NULL,          '9811111112'),
(3, 16, '1992-01-25', 'FEMALE', 'A+',  'C-9, Indirapuram, Ghaziabad, Uttar Pradesh',   'Dust',        '9811111113'),
(4, 17, '1975-11-30', 'MALE',   'AB+', '221, Raj Nagar Extension, Ghaziabad',          NULL,          '9811111114'),
(5, 18, '2000-07-08', 'FEMALE', 'O-',  'Flat 504, Gaur City 2, Greater Noida West',    'Sulfa drugs', '9811111115'),
(6, 19, '1985-03-17', 'MALE',   'B-',  '12, Vaishali Sector 4, Ghaziabad',             NULL,          '9811111116');

-- ---------------------------------------------------------------------
-- Helper (temporary, exists only while this script runs):
-- appointment date = today + offset, moved one more day away from today
-- if it lands on that doctor's weekly off.
-- ---------------------------------------------------------------------
CREATE FUNCTION pg_temp.visit_date(p_doctor_id BIGINT, p_offset INT) RETURNS DATE AS $$
    SELECT CASE
             WHEN d.weekly_off IS NOT NULL
              AND EXTRACT(DOW FROM CURRENT_DATE + p_offset)::INT = d.weekly_off
             THEN CURRENT_DATE + p_offset + (CASE WHEN p_offset < 0 THEN -1 ELSE 1 END)
             ELSE CURRENT_DATE + p_offset
           END
      FROM doctors d
     WHERE d.id = p_doctor_id;
$$ LANGUAGE sql;

-- ---------------------------------------------------------------------
-- 4. APPOINTMENTS  (fee is copied from the doctor at booking time)
--    patient ids: 1 Priya, 2 Rahul, 3 Ananya, 4 Mohit, 5 Sneha, 6 Vikas
-- ---------------------------------------------------------------------
INSERT INTO appointments (id, patient_id, doctor_id, appointment_date, slot_time, reason, status, consultation_fee)
SELECT v.id, v.patient_id, v.doctor_id, pg_temp.visit_date(v.doctor_id, v.day_offset),
       v.slot_time::TIME, v.reason, v.status::appointment_status, d.consultation_fee
  FROM (VALUES
    -- TODAY: Dr. Rao's queue (doctor 1 works every day)
    ( 1, 2,  1,   0, '10:00', 'Chest pain on exertion',                                  'CONFIRMED'),
    ( 2, 3,  1,   0, '10:30', 'Follow-up: blood pressure review',                        'CONFIRMED'),
    ( 3, 4,  1,   0, '11:30', 'Palpitations and dizziness',                              'CONFIRMED'),
    ( 4, 5,  1,   0, '12:00', 'ECG report review',                                       'CONFIRMED'),
    -- LAST 7 DAYS (feeds the admin "appointments last 7 days" chart)
    ( 5, 1,  1,  -6, '11:00', 'Chest discomfort and breathlessness on climbing stairs',  'COMPLETED'),
    ( 6, 1,  5,  -3, '10:00', 'Fever, body ache and sore throat for 3 days',             'COMPLETED'),
    ( 7, 2,  2,  -5, '11:30', 'Itchy skin rash on both arms',                            'COMPLETED'),
    ( 8, 3,  3,  -4, '09:30', 'Persistent cough and cold',                               'COMPLETED'),
    ( 9, 4,  4,  -2, '15:00', 'Right knee pain while walking',                           'COMPLETED'),
    (10, 5,  6,  -1, '10:30', 'Recurring migraine headaches',                            'COMPLETED'),
    (11, 6,  5,  -1, '09:40', 'Sore throat',                                             'NO_SHOW'),
    (12, 2,  7,  -2, '16:00', 'Routine heart check-up',                                  'COMPLETED'),
    (13, 1,  2,  -4, '12:00', 'Acne consultation',                                       'CANCELLED'),
    (14, 4,  5,  -6, '11:00', 'Diabetes follow-up',                                      'COMPLETED'),
    (15, 5,  9,  -5, '11:00', 'Routine gynecology check-up',                             'COMPLETED'),
    (16, 6, 10,  -3, '12:30', 'Ear pain and blocked ear',                                'COMPLETED'),
    (17, 3, 11,  -6, '13:00', 'Hair fall',                                               'CANCELLED'),
    -- OLDER VISITS (Priya's visit history, revenue trend)
    (18, 1,  5, -25, '09:20', 'Seasonal allergy - sneezing and runny nose',              'COMPLETED'),
    (19, 2,  1, -30, '10:00', 'Blood pressure follow-up',                                'COMPLETED'),
    -- UPCOMING
    (20, 1,  2,   2, '11:00', 'Skin allergy follow-up',                                  'CONFIRMED'),
    (21, 2,  4,   1, '14:30', 'Lower back pain',                                         'CONFIRMED'),
    (22, 6,  1,   1, '10:00', 'Chest tightness',                                         'CONFIRMED'),
    (23, 5,  8,   3, '17:30', 'High fever since yesterday',                              'CONFIRMED'),
    (24, 4, 12,   4, '10:30', 'Shoulder pain follow-up (booked before doctor went on leave)', 'CONFIRMED')
  ) AS v(id, patient_id, doctor_id, day_offset, slot_time, reason, status)
  JOIN doctors d ON d.id = v.doctor_id;

-- ids 1-24 were set by hand above, so move the counter past them first
SELECT setval(pg_get_serial_sequence('appointments', 'id'), (SELECT MAX(id) FROM appointments));

-- Older completed visits: 3 per doctor (41-72 days ago), so every doctor has
-- history, revenue and reviews. Slot = 1st, 2nd, 3rd slot of the doctor's day.
INSERT INTO appointments (patient_id, doctor_id, appointment_date, slot_time, reason, status, consultation_fee)
SELECT ((d.id + n) % 6) + 1,
       d.id,
       pg_temp.visit_date(d.id, -(30 + n * 10 + d.id::INT)),
       d.start_time + make_interval(mins => (n - 1) * d.slot_duration_minutes),
       (ARRAY['Routine consultation', 'Follow-up visit', 'Review of test reports'])[n],
       'COMPLETED',
       d.consultation_fee
  FROM doctors d
 CROSS JOIN generate_series(1, 3) AS n;

-- Each booking was made 2 days before the visit (never in the future)
UPDATE appointments
   SET created_at = LEAST(appointment_date - INTERVAL '2 days' + TIME '09:15', NOW() - INTERVAL '1 hour');

-- ---------------------------------------------------------------------
-- 5. MEDICINES  (price is per unit: tablet / capsule / sachet / bottle / tube)
-- ---------------------------------------------------------------------
INSERT INTO medicines (id, name, category, description, price, stock, expiry_date) VALUES
( 1, 'Paracetamol 500mg',      'Tablet',    'Fever and mild pain relief',                    2.00, 500, CURRENT_DATE + 540),
( 2, 'Cetirizine 10mg',        'Tablet',    'Antihistamine for allergy, sneezing, itching',  3.00, 300, CURRENT_DATE + 420),
( 3, 'Azithromycin 500mg',     'Tablet',    'Antibiotic for respiratory infections',        25.00,  60, CURRENT_DATE + 365),
( 4, 'Vitamin C 500mg',        'Tablet',    'Immunity supplement',                           5.00, 200, CURRENT_DATE + 600),
( 5, 'Omeprazole 20mg',        'Capsule',   'Acidity and gastric reflux',                    6.00, 150, CURRENT_DATE + 300),
( 6, 'Amoxicillin 500mg',      'Capsule',   'Antibiotic (penicillin group)',                 9.00,  80, CURRENT_DATE + 270),
( 7, 'Ibuprofen 400mg',        'Tablet',    'Pain and inflammation',                         3.50, 240, CURRENT_DATE + 480),
( 8, 'Metformin 500mg',        'Tablet',    'Type 2 diabetes',                               2.50, 400, CURRENT_DATE + 500),
( 9, 'Amlodipine 5mg',         'Tablet',    'High blood pressure',                           4.00, 180, CURRENT_DATE + 450),
(10, 'Atorvastatin 10mg',      'Tablet',    'Cholesterol control',                           8.00,   8, CURRENT_DATE + 400),  -- LOW STOCK
(11, 'Pantoprazole 40mg',      'Tablet',    'Acidity, protects stomach with aspirin',        7.00,   0, CURRENT_DATE + 380),  -- OUT OF STOCK
(12, 'Cough Syrup 100ml',      'Syrup',     'Dextromethorphan cough suppressant',          110.00,  40, CURRENT_DATE + 200),
(13, 'ORS Sachet',             'Sachet',    'Oral rehydration salts',                       22.00, 300, CURRENT_DATE + 700),
(14, 'Montelukast 10mg',       'Tablet',    'Allergic rhinitis and asthma',                 12.00,  90, CURRENT_DATE + 330),
(15, 'Clopidogrel 75mg',       'Tablet',    'Blood thinner after heart procedures',          9.50,   6, CURRENT_DATE + 410),  -- LOW STOCK
(16, 'Calcium + Vitamin D3',   'Tablet',    'Bone health supplement',                        6.00, 160, CURRENT_DATE + 560),
(17, 'Diclofenac Gel 30g',     'Gel',       'Topical pain relief for joints and muscles',   95.00,  35, CURRENT_DATE + 250),
(18, 'Levocetirizine 5mg',     'Tablet',    'Antihistamine for allergies',                   4.50,  70, CURRENT_DATE - 20),   -- EXPIRED (R8)
(19, 'Aspirin 75mg',           'Tablet',    'Low-dose blood thinner for heart patients',     1.50, 350, CURRENT_DATE + 520),
(20, 'Insulin Glargine Pen',   'Injection', 'Long-acting insulin, keep refrigerated',      780.00,  12, CURRENT_DATE + 150),
(21, 'Calamine Lotion 100ml',  'Lotion',    'Soothes itching and skin rashes',             120.00,  30, CURRENT_DATE + 600);

-- ---------------------------------------------------------------------
-- 6. PRESCRIPTIONS  (only for COMPLETED visits, doctor/patient match the visit)
-- ---------------------------------------------------------------------
INSERT INTO prescriptions (id, appointment_id, doctor_id, patient_id, notes, created_at)
SELECT v.id, a.id, a.doctor_id, a.patient_id, v.notes,
       a.appointment_date + a.slot_time + INTERVAL '20 minutes'
  FROM (VALUES
    (1,  5, 'Suspected stable angina. Low-salt diet, avoid heavy exertion. Lipid profile advised. Review after 2 weeks.'),
    (2,  6, 'Viral fever. Plenty of fluids and rest. Come back if fever lasts more than 3 days.'),
    (3,  7, 'Contact dermatitis. Avoid harsh soaps and detergents. Use cotton clothes.'),
    (4,  8, 'Upper respiratory tract infection. Steam inhalation twice daily.'),
    (5, 10, 'Migraine without aura. Maintain regular sleep, avoid skipping meals and screen time late at night.'),
    (6, 14, 'Type 2 diabetes, sugar under control. Continue diet and 30-minute daily walk. HbA1c after 3 months.')
  ) AS v(id, appointment_id, notes)
  JOIN appointments a ON a.id = v.appointment_id;

INSERT INTO prescription_items (prescription_id, medicine_id, dose, frequency, duration, quantity, instructions) VALUES
-- Rx 1 - Priya / Dr. Rao (contains an out-of-stock and a low-stock medicine)
(1, 19, '75 mg',   '0-0-1',            '30 days', 30, 'After dinner'),
(1, 10, '10 mg',   '0-0-1',            '30 days', 30, 'After dinner'),
(1, 11, '40 mg',   '1-0-0',            '14 days', 14, 'Before breakfast'),
-- Rx 2 - Priya / Dr. Mehta
(2,  1, '500 mg',  '1-1-1',            '3 days',   9, 'After food'),
(2,  2, '10 mg',   '0-0-1',            '5 days',   5, 'At bedtime'),
(2, 13, '1 sachet','Twice a day',      '3 days',   6, 'Dissolve in 1 litre of water'),
-- Rx 3 - Rahul / Dr. Kapoor
(3,  2, '10 mg',   '0-0-1',            '7 days',   7, 'At bedtime'),
(3, 21, 'Apply',   'Twice a day',      '7 days',   1, 'Apply thin layer on rash'),
-- Rx 4 - Ananya / Dr. Khan
(4, 12, '5 ml',    '1-1-1',            '5 days',   1, 'After food'),
(4,  1, '500 mg',  '1-0-1',            '3 days',   6, 'Only if fever'),
(4,  6, '500 mg',  '1-0-1',            '5 days',  10, 'Complete the full course'),
-- Rx 5 - Sneha / Dr. Verma
(5,  7, '400 mg',  'When needed',      '5 days',  10, 'After food, max 2 per day'),
(5,  5, '20 mg',   '1-0-0',            '5 days',   5, 'Before breakfast'),
-- Rx 6 - Mohit / Dr. Mehta
(6,  8, '500 mg',  '1-0-1',            '30 days', 60, 'After meals'),
(6, 16, '1 tablet','0-1-0',            '30 days', 30, 'After lunch');

-- ---------------------------------------------------------------------
-- 7. PHARMACY ORDERS  (unit_price copied at order time)
-- ---------------------------------------------------------------------
INSERT INTO orders (id, patient_id, prescription_id, total_amount, status, created_at, updated_at) VALUES
(1, 1, 2,    165.00, 'DELIVERED', NOW() - INTERVAL '3 days',  NOW() - INTERVAL '2 days 18 hours'),
(2, 2, 3,    141.00, 'PENDING',   NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
(3, 4, 6,    330.00, 'DELIVERED', NOW() - INTERVAL '5 days',  NOW() - INTERVAL '4 days 20 hours'),
(4, 5, NULL, 238.00, 'PENDING',   NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours'),
(5, 3, 4,    212.00, 'DELIVERED', NOW() - INTERVAL '3 days',  NOW() - INTERVAL '2 days 20 hours'),
(6, 6, NULL,  35.00, 'CANCELLED', NOW() - INTERVAL '2 days',  NOW() - INTERVAL '1 day 23 hours');

INSERT INTO order_items (order_id, medicine_id, quantity, unit_price) VALUES
(1,  1,  9,   2.00), (1,  2,  5,   3.00), (1, 13,  6,  22.00),   -- 18 + 15 + 132 = 165
(2,  2,  7,   3.00), (2, 21,  1, 120.00),                        -- 21 + 120      = 141
(3,  8, 60,   2.50), (3, 16, 30,   6.00),                        -- 150 + 180     = 330
(4,  4, 30,   5.00), (4, 13,  4,  22.00),                        -- 150 + 88      = 238
(5, 12,  1, 110.00), (5,  1,  6,   2.00), (5,  6, 10,   9.00),   -- 110 + 12 + 90 = 212
(6,  7, 10,   3.50);                                             -- 35

-- ---------------------------------------------------------------------
-- 8. LAB TESTS (master list) + LAB BOOKINGS
-- ---------------------------------------------------------------------
INSERT INTO lab_tests (id, name, description, price, turnaround_hours) VALUES
(1, 'Complete Blood Count (CBC)',     'Haemoglobin, WBC, RBC and platelet count',         350, 24),
(2, 'Lipid Profile',                  'Total cholesterol, HDL, LDL, triglycerides',       600, 24),
(3, 'HbA1c',                          'Average blood sugar over the last 3 months',       500, 24),
(4, 'Liver Function Test (LFT)',      'Bilirubin, SGOT, SGPT, ALP, proteins',             700, 24),
(5, 'Thyroid Profile (T3, T4, TSH)',  'Thyroid hormone levels',                           550, 24),
(6, 'Vitamin D (25-OH)',              'Vitamin D level in blood',                        1200, 48),
(7, 'Kidney Function Test (KFT)',     'Urea, creatinine, uric acid, electrolytes',        650, 24),
(8, 'Urine Routine',                  'Physical, chemical and microscopic urine exam',    200, 12);

INSERT INTO lab_bookings (patient_id, lab_test_id, ordered_by_doctor_id, prescription_id,
                          booking_date, price, status, report_url, created_at, updated_at) VALUES
(1, 2, 1,    1,    CURRENT_DATE - 5, 600, 'REPORT_READY',     '/uploads/reports/sample-lab-report.pdf', NOW() - INTERVAL '6 days',  NOW() - INTERVAL '4 days'),
(1, 3, NULL, NULL, CURRENT_DATE + 3, 500, 'BOOKED',           NULL,                                     NOW() - INTERVAL '1 day',   NOW() - INTERVAL '1 day'),
(2, 1, NULL, NULL, CURRENT_DATE - 1, 350, 'SAMPLE_COLLECTED', NULL,                                     NOW() - INTERVAL '2 days',  NOW() - INTERVAL '1 day'),
(4, 3, 5,    6,    CURRENT_DATE - 5, 500, 'REPORT_READY',     '/uploads/reports/sample-lab-report.pdf', NOW() - INTERVAL '6 days',  NOW() - INTERVAL '4 days'),
(5, 5, NULL, NULL, CURRENT_DATE + 1, 550, 'BOOKED',           NULL,                                     NOW() - INTERVAL '3 hours', NOW() - INTERVAL '3 hours'),
(3, 1, 3,    4,    CURRENT_DATE - 3, 350, 'REPORT_READY',     '/uploads/reports/sample-lab-report.pdf', NOW() - INTERVAL '4 days',  NOW() - INTERVAL '2 days'),
(6, 6, NULL, NULL, CURRENT_DATE - 2, 1200,'SAMPLE_COLLECTED', NULL,                                     NOW() - INTERVAL '3 days',  NOW() - INTERVAL '2 days'),
(2, 4, NULL, NULL, CURRENT_DATE,     650, 'BOOKED',           NULL,                                     NOW() - INTERVAL '5 hours', NOW() - INTERVAL '5 hours');   -- due today: lab desk can collect it

-- ---------------------------------------------------------------------
-- 9. REVIEWS  (only for COMPLETED visits; one per visit)
--    Priya's visit #5 with Dr. Rao is left un-reviewed so she can review it in the demo.
-- ---------------------------------------------------------------------
INSERT INTO reviews (appointment_id, doctor_id, patient_id, rating, comment, created_at)
SELECT a.id, a.doctor_id, a.patient_id, v.rating, v.comment, a.appointment_date + INTERVAL '1 day'
  FROM (VALUES
    ( 6, 5, 'Quick diagnosis and the medicines worked within two days.'),
    ( 7, 4, 'Explained the cause of the rash clearly. Rash is gone now.'),
    (10, 5, 'Very thorough. Finally understood what triggers my migraines.'),
    (12, 4, 'Good doctor, a bit of waiting time at the clinic.'),
    (14, 4, 'Calm and patient, gave practical diet advice.'),
    (18, 5, 'Very caring doctor, listened to everything.')
  ) AS v(appointment_id, rating, comment)
  JOIN appointments a ON a.id = v.appointment_id;

-- Reviews for the older generated visits (one per visit)
INSERT INTO reviews (appointment_id, doctor_id, patient_id, rating, comment, created_at)
SELECT a.id, a.doctor_id, a.patient_id,
       (ARRAY[5, 4, 5, 4, 3, 5, 4])[((a.id * 3 + a.doctor_id) % 7) + 1],
       (ARRAY['Excellent consultation, very knowledgeable.',
              'Doctor was friendly and explained the treatment well.',
              'Good experience overall, clinic was clean.',
              'Helpful, but the appointment started 20 minutes late.',
              'Prescribed only what was needed. Felt better in a week.',
              'Very professional and on time.'])[(a.id % 6) + 1],
       a.appointment_date + INTERVAL '1 day'
  FROM appointments a
 WHERE a.id > 24;

-- Doctor rating = average of their reviews
UPDATE doctors d
   SET rating = COALESCE((SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.doctor_id = d.id), 0);

-- ---------------------------------------------------------------------
-- 10. SYMPTOM -> SPECIALIZATION mappings (for "search by symptom")
-- ---------------------------------------------------------------------
INSERT INTO symptom_mappings (keyword, specialization)
SELECT k, 'General Physician' FROM unnest(ARRAY['fever','cold','cough','flu','body ache','fatigue','weakness',
       'diabetes','sugar','infection','vomiting','diarrhea','acidity','stomach pain','typhoid','dengue','viral']) AS k
UNION ALL
SELECT k, 'Cardiologist' FROM unnest(ARRAY['chest pain','heart','palpitations','blood pressure','bp',
       'hypertension','cholesterol','breathlessness','ecg']) AS k
UNION ALL
SELECT k, 'Dermatologist' FROM unnest(ARRAY['skin','rash','acne','pimples','itching','hair fall','eczema',
       'allergy','dandruff','pigmentation']) AS k
UNION ALL
SELECT k, 'Pediatrician' FROM unnest(ARRAY['child','baby','infant','kid','vaccination','newborn']) AS k
UNION ALL
SELECT k, 'Orthopedic' FROM unnest(ARRAY['bone','joint pain','knee pain','back pain','fracture',
       'shoulder pain','sprain','arthritis','neck pain']) AS k
UNION ALL
SELECT k, 'Neurologist' FROM unnest(ARRAY['migraine','headache','seizure','numbness','dizziness',
       'memory loss','stroke','nerve pain']) AS k
UNION ALL
SELECT k, 'Gynecologist' FROM unnest(ARRAY['pregnancy','periods','pcos','menstrual','women health']) AS k
UNION ALL
SELECT k, 'ENT Specialist' FROM unnest(ARRAY['ear pain','throat','sore throat','sinus','nose','hearing',
       'tonsils','blocked ear']) AS k;

-- ---------------------------------------------------------------------
-- Move the id counters past the ids we inserted by hand, so the next
-- INSERT from the app does not collide (e.g. new user gets id 21).
-- ---------------------------------------------------------------------
SELECT setval(pg_get_serial_sequence('users', 'id'),              (SELECT MAX(id) FROM users));
SELECT setval(pg_get_serial_sequence('doctors', 'id'),            (SELECT MAX(id) FROM doctors));
SELECT setval(pg_get_serial_sequence('patients', 'id'),           (SELECT MAX(id) FROM patients));
SELECT setval(pg_get_serial_sequence('appointments', 'id'),       (SELECT MAX(id) FROM appointments));
SELECT setval(pg_get_serial_sequence('prescriptions', 'id'),      (SELECT MAX(id) FROM prescriptions));
SELECT setval(pg_get_serial_sequence('prescription_items', 'id'), (SELECT MAX(id) FROM prescription_items));
SELECT setval(pg_get_serial_sequence('medicines', 'id'),          (SELECT MAX(id) FROM medicines));
SELECT setval(pg_get_serial_sequence('orders', 'id'),             (SELECT MAX(id) FROM orders));
SELECT setval(pg_get_serial_sequence('order_items', 'id'),        (SELECT MAX(id) FROM order_items));
SELECT setval(pg_get_serial_sequence('lab_tests', 'id'),          (SELECT MAX(id) FROM lab_tests));
SELECT setval(pg_get_serial_sequence('lab_bookings', 'id'),       (SELECT MAX(id) FROM lab_bookings));
SELECT setval(pg_get_serial_sequence('reviews', 'id'),            (SELECT MAX(id) FROM reviews));

COMMIT;
