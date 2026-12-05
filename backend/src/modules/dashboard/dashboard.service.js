// Dashboards: every number is calculated live from the database.
// (Golden rule of the task: change a row in the DB -> the dashboard changes.)
import { query } from '../../config/db.js';
import { LOW_STOCK_THRESHOLD } from '../../config/constants.js';
import { listAppointments, getQueue } from '../appointments/appointments.service.js';
import { listOrders } from '../orders/orders.service.js';
import { listPrescriptions } from '../prescriptions/prescriptions.service.js';

const one = async (sql, params) => (await query(sql, params)).rows[0];
const many = async (sql, params) => (await query(sql, params)).rows;
const money = (n) => Math.round(Number(n) * 100) / 100;

// Last 7 days as rows (including days with zero), oldest first
const LAST_7_DAYS = `generate_series(CURRENT_DATE - 6, CURRENT_DATE, INTERVAL '1 day') AS g(day)`;

// =====================================================================
// PATIENT
// =====================================================================
export async function patientDashboard(user) {
  const pid = user.patientId;

  const kpi = await one(
    `SELECT
       (SELECT COUNT(*) FROM appointments
         WHERE patient_id = $1 AND status = 'CONFIRMED'
           AND appointment_date + slot_time > LOCALTIMESTAMP)::INT                       AS upcoming_appointments,
       (SELECT COUNT(*) FROM prescriptions
         WHERE patient_id = $1 AND created_at >= CURRENT_DATE - 30)::INT                AS active_prescriptions,
       (SELECT COUNT(*) FROM lab_bookings WHERE patient_id = $1 AND status = 'REPORT_READY')::INT AS lab_reports_ready,
       (SELECT COALESCE(SUM(total_amount), 0) FROM orders
         WHERE patient_id = $1 AND status <> 'CANCELLED'
           AND created_at >= DATE_TRUNC('month', LOCALTIMESTAMP))                       AS medicine_spend_this_month,
       (SELECT COUNT(*) FROM orders WHERE patient_id = $1 AND status = 'PENDING')::INT  AS pending_orders`,
    [pid]
  );

  const next = await listAppointments(user, { scope: 'upcoming', limit: 1 });
  const recent = await listAppointments(user, { scope: 'past', limit: 5 });

  // "Report Ready" status for visits whose prescription led to a finished lab report
  const ready = await many(
    `SELECT DISTINCT rx.appointment_id FROM lab_bookings lb
       JOIN prescriptions rx ON rx.id = lb.prescription_id
      WHERE lb.patient_id = $1 AND lb.status = 'REPORT_READY'`,
    [pid]
  );
  const readySet = new Set(ready.map((r) => r.appointment_id));

  const notifications = await many(
    `SELECT 'APPOINTMENT_SOON' AS type, a.id AS ref_id,
            'Appointment with ' || du.name || ' on ' || TO_CHAR(a.appointment_date, 'DD Mon') || ' at ' || TO_CHAR(a.slot_time, 'HH24:MI') AS message
       FROM appointments a JOIN doctors d ON d.id = a.doctor_id JOIN users du ON du.id = d.user_id
      WHERE a.patient_id = $1 AND a.status = 'CONFIRMED'
        AND a.appointment_date + a.slot_time BETWEEN LOCALTIMESTAMP AND LOCALTIMESTAMP + INTERVAL '48 hours'
     UNION ALL
     SELECT 'REPORT_READY', lb.id, lt.name || ' report is ready to download'
       FROM lab_bookings lb JOIN lab_tests lt ON lt.id = lb.lab_test_id
      WHERE lb.patient_id = $1 AND lb.status = 'REPORT_READY' AND lb.updated_at >= NOW() - INTERVAL '7 days'
     UNION ALL
     SELECT 'ORDER_DELIVERED', o.id, 'Medicine order #' || o.id || ' has been delivered'
       FROM orders o
      WHERE o.patient_id = $1 AND o.status = 'DELIVERED' AND o.updated_at >= NOW() - INTERVAL '3 days'`,
    [pid]
  );

  return {
    kpis: {
      upcomingAppointments: kpi.upcoming_appointments,
      activePrescriptions: kpi.active_prescriptions,
      labReportsReady: kpi.lab_reports_ready,
      medicineSpendThisMonth: money(kpi.medicine_spend_this_month),
      pendingOrders: kpi.pending_orders,
    },
    nextAppointment: next.appointments[0] ?? null,
    recentVisits: recent.appointments.map((a) => ({
      id: a.id,
      date: a.date,
      slotTime: a.slotTime,
      doctor: a.doctor,
      reason: a.reason,
      status: a.status,
      // What the "Recent visits" table shows: Completed / Report Ready / Cancelled / No-show
      displayStatus: readySet.has(a.id) ? 'REPORT_READY' : a.status,
      prescriptionId: a.prescriptionId,
      canReview: a.canReview,
    })),
    notifications: {
      count: notifications.length,
      items: notifications.map((n) => ({ type: n.type, refId: n.ref_id, message: n.message })),
    },
  };
}

// =====================================================================
// DOCTOR
// =====================================================================
export async function doctorDashboard(user) {
  const did = user.doctorId;
  const today = await getQueue(user, {});

  const kpi = await one(
    `SELECT
       (SELECT COUNT(*) FROM appointments
         WHERE doctor_id = $1 AND status = 'CONFIRMED'
           AND appointment_date BETWEEN CURRENT_DATE + 1 AND CURRENT_DATE + 7)::INT        AS upcoming_7_days,
       (SELECT COUNT(DISTINCT patient_id) FROM appointments
         WHERE doctor_id = $1 AND status = 'COMPLETED')::INT                              AS total_patients,
       (SELECT COUNT(*) FROM prescriptions
         WHERE doctor_id = $1 AND created_at >= DATE_TRUNC('month', LOCALTIMESTAMP))::INT AS prescriptions_this_month,
       (SELECT COUNT(*) FROM lab_bookings
         WHERE ordered_by_doctor_id = $1 AND status = 'REPORT_READY')::INT                AS lab_reports_ready,
       d.rating,
       (SELECT COUNT(*) FROM reviews WHERE doctor_id = $1)::INT                           AS review_count
     FROM doctors d WHERE d.id = $1`,
    [did]
  );

  const week = await many(
    `SELECT g.day::DATE AS date, TO_CHAR(g.day, 'Dy') AS label,
            COUNT(a.id) FILTER (WHERE a.status = 'COMPLETED')::INT AS completed,
            COUNT(a.id) FILTER (WHERE a.status = 'NO_SHOW')::INT   AS no_show
       FROM ${LAST_7_DAYS}
       LEFT JOIN appointments a ON a.appointment_date = g.day::DATE AND a.doctor_id = $1
      GROUP BY g.day ORDER BY g.day`,
    [did]
  );

  const recentRx = await listPrescriptions(user, { limit: 5 });

  return {
    today: {
      date: today.date,
      ...today.summary,
      nextPatient: today.queue.find((q) => q.status === 'CONFIRMED') ?? null,
    },
    kpis: {
      todayAppointments: today.summary.total,
      waitingToday: today.summary.waiting,
      upcoming7Days: kpi.upcoming_7_days,
      totalPatients: kpi.total_patients,
      prescriptionsThisMonth: kpi.prescriptions_this_month,
      labReportsReady: kpi.lab_reports_ready,
      rating: kpi.rating,
      reviewCount: kpi.review_count,
    },
    charts: {
      last7Days: week.map((w) => ({ date: w.date, label: w.label, completed: w.completed, noShow: w.no_show })),
    },
    recentPrescriptions: recentRx.prescriptions,
  };
}

// =====================================================================
// PHARMACIST
// =====================================================================
export async function pharmacistDashboard(user) {
  const kpi = await one(
    `SELECT
       (SELECT COUNT(*) FROM medicines WHERE is_active)::INT                                                  AS total_medicines,
       (SELECT COUNT(*) FROM medicines WHERE is_active AND stock > 0 AND stock < ${LOW_STOCK_THRESHOLD})::INT AS low_stock,
       (SELECT COUNT(*) FROM medicines WHERE is_active AND stock = 0)::INT                                    AS out_of_stock,
       (SELECT COUNT(*) FROM medicines WHERE is_active AND expiry_date < CURRENT_DATE)::INT                   AS expired,
       (SELECT COUNT(*) FROM medicines WHERE is_active
          AND expiry_date >= CURRENT_DATE AND expiry_date < CURRENT_DATE + 30)::INT                           AS expiring_soon,
       (SELECT COUNT(*) FROM orders WHERE status = 'PENDING')::INT                                            AS pending_orders,
       (SELECT COUNT(*) FROM orders WHERE status = 'DELIVERED' AND updated_at >= CURRENT_DATE)::INT           AS delivered_today,
       (SELECT COALESCE(SUM(total_amount), 0) FROM orders
         WHERE status <> 'CANCELLED' AND created_at >= DATE_TRUNC('month', LOCALTIMESTAMP))                   AS sales_this_month`
  );

  const lowStock = await many(
    `SELECT id, name, category, stock, expiry_date, (expiry_date < CURRENT_DATE) AS is_expired
       FROM medicines
      WHERE is_active AND (stock < ${LOW_STOCK_THRESHOLD} OR expiry_date < CURRENT_DATE)
      ORDER BY stock, expiry_date LIMIT 10`
  );

  const sales = await many(
    `SELECT g.day::DATE AS date, TO_CHAR(g.day, 'Dy') AS label,
            COALESCE(SUM(o.total_amount), 0) AS amount, COUNT(o.id)::INT AS orders
       FROM ${LAST_7_DAYS}
       LEFT JOIN orders o ON o.created_at::DATE = g.day::DATE AND o.status <> 'CANCELLED'
      GROUP BY g.day ORDER BY g.day`
  );

  const pending = await listOrders(user, { status: 'PENDING', limit: 5 });

  return {
    kpis: {
      totalMedicines: kpi.total_medicines,
      lowStock: kpi.low_stock,
      outOfStock: kpi.out_of_stock,
      expired: kpi.expired,
      expiringSoon: kpi.expiring_soon,
      pendingOrders: kpi.pending_orders,
      deliveredToday: kpi.delivered_today,
      salesThisMonth: money(kpi.sales_this_month),
    },
    stockAlerts: lowStock.map((m) => ({
      id: m.id, name: m.name, category: m.category, stock: m.stock, expiryDate: m.expiry_date,
      alert: m.is_expired ? 'EXPIRED' : m.stock === 0 ? 'OUT_OF_STOCK' : 'LOW_STOCK',
    })),
    charts: {
      salesLast7Days: sales.map((s) => ({ date: s.date, label: s.label, amount: money(s.amount), orders: s.orders })),
    },
    pendingOrders: pending.orders,
  };
}

// =====================================================================
// ADMIN
// =====================================================================
export async function adminDashboard() {
  const kpi = await one(
    `SELECT
       (SELECT COUNT(*) FROM patients p JOIN users u ON u.id = p.user_id WHERE u.is_active)::INT                AS total_patients,
       (SELECT COUNT(*) FROM doctors d JOIN users u ON u.id = d.user_id WHERE u.is_active AND d.is_available)::INT AS total_doctors,
       (SELECT COUNT(*) FROM appointments WHERE appointment_date = CURRENT_DATE AND status <> 'CANCELLED')::INT AS todays_appointments,
       (SELECT COUNT(*) FROM appointments WHERE appointment_date = CURRENT_DATE AND status = 'COMPLETED')::INT  AS todays_completed,
       (SELECT COALESCE(SUM(consultation_fee), 0) FROM appointments WHERE status = 'COMPLETED')                AS revenue_consultations,
       (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE status <> 'CANCELLED')                         AS revenue_medicines,
       (SELECT COALESCE(SUM(price), 0) FROM lab_bookings)                                                      AS revenue_lab,
       (SELECT COUNT(*) FROM orders WHERE status = 'PENDING')::INT                                             AS pending_orders,
       (SELECT COUNT(*) FROM lab_bookings WHERE status <> 'REPORT_READY')::INT                                 AS pending_lab_tests,
       (SELECT COUNT(*) FROM medicines WHERE is_active AND (stock < ${LOW_STOCK_THRESHOLD} OR expiry_date < CURRENT_DATE))::INT AS stock_alerts`
  );

  // Bar chart: appointments per day, last 7 days
  const last7 = await many(
    `SELECT g.day::DATE AS date, TO_CHAR(g.day, 'Dy') AS label,
            COUNT(a.id) FILTER (WHERE a.status <> 'CANCELLED')::INT AS total,
            COUNT(a.id) FILTER (WHERE a.status = 'COMPLETED')::INT  AS completed,
            COUNT(a.id) FILTER (WHERE a.status = 'CANCELLED')::INT  AS cancelled
       FROM ${LAST_7_DAYS}
       LEFT JOIN appointments a ON a.appointment_date = g.day::DATE
      GROUP BY g.day ORDER BY g.day`
  );

  // Donut: unique patients per department (specialization)
  const departments = await many(
    `SELECT d.specialization AS department,
            COUNT(DISTINCT a.patient_id)::INT AS patients,
            COUNT(a.id)::INT AS appointments
       FROM appointments a JOIN doctors d ON d.id = a.doctor_id
      WHERE a.status <> 'CANCELLED'
      GROUP BY d.specialization
      ORDER BY patients DESC, department`
  );

  // Line chart: revenue per month, last 6 months
  const revenueTrend = await many(
    `SELECT TO_CHAR(m.month, 'Mon YYYY') AS label, m.month::DATE AS month,
            (SELECT COALESCE(SUM(consultation_fee), 0) FROM appointments
              WHERE status = 'COMPLETED' AND DATE_TRUNC('month', appointment_date) = m.month) AS consultations,
            (SELECT COALESCE(SUM(total_amount), 0) FROM orders
              WHERE status <> 'CANCELLED' AND DATE_TRUNC('month', created_at::DATE) = m.month)  AS medicines,
            (SELECT COALESCE(SUM(price), 0) FROM lab_bookings
              WHERE DATE_TRUNC('month', booking_date) = m.month)                                AS lab
       FROM generate_series(DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '5 months',
                            DATE_TRUNC('month', CURRENT_DATE), INTERVAL '1 month') AS m(month)
      ORDER BY m.month`
  );

  // Tables
  const latestAppointments = await many(
    `SELECT a.id, a.appointment_date, TO_CHAR(a.slot_time, 'HH24:MI') AS slot_time, a.status, a.created_at,
            pu.name AS patient_name, du.name AS doctor_name, d.specialization
       FROM appointments a
       JOIN patients p ON p.id = a.patient_id JOIN users pu ON pu.id = p.user_id
       JOIN doctors d  ON d.id = a.doctor_id  JOIN users du ON du.id = d.user_id
      ORDER BY a.created_at DESC, a.id DESC LIMIT 6`
  );
  const lowStock = await many(
    `SELECT id, name, stock, expiry_date, (expiry_date < CURRENT_DATE) AS is_expired
       FROM medicines WHERE is_active AND (stock < ${LOW_STOCK_THRESHOLD} OR expiry_date < CURRENT_DATE)
      ORDER BY stock, expiry_date LIMIT 6`
  );
  const registrations = await many(
    `SELECT u.id, u.name, u.email, u.phone, u.created_at, p.id AS patient_id
       FROM users u JOIN patients p ON p.user_id = u.id
      ORDER BY u.created_at DESC LIMIT 6`
  );

  const rc = money(kpi.revenue_consultations);
  const rm = money(kpi.revenue_medicines);
  const rl = money(kpi.revenue_lab);

  return {
    kpis: {
      totalPatients: kpi.total_patients,
      totalDoctors: kpi.total_doctors,
      todaysAppointments: kpi.todays_appointments,
      todaysCompleted: kpi.todays_completed,
      revenue: { total: money(rc + rm + rl), consultations: rc, medicines: rm, labTests: rl },
      pendingOrders: kpi.pending_orders,
      pendingLabTests: kpi.pending_lab_tests,
      stockAlerts: kpi.stock_alerts,
    },
    charts: {
      appointmentsLast7Days: last7.map((r) => ({
        date: r.date, label: r.label, total: r.total, completed: r.completed, cancelled: r.cancelled,
      })),
      patientsByDepartment: departments.map((r) => ({
        department: r.department, patients: r.patients, appointments: r.appointments,
      })),
      revenueTrend: revenueTrend.map((r) => {
        const c = money(r.consultations), m = money(r.medicines), l = money(r.lab);
        return { month: r.month, label: r.label, consultations: c, medicines: m, labTests: l, total: money(c + m + l) };
      }),
    },
    tables: {
      latestAppointments: latestAppointments.map((a) => ({
        id: a.id, date: a.appointment_date, slotTime: a.slot_time, status: a.status, bookedAt: a.created_at,
        patientName: a.patient_name, doctorName: a.doctor_name, specialization: a.specialization,
      })),
      lowStockMedicines: lowStock.map((m) => ({
        id: m.id, name: m.name, stock: m.stock, expiryDate: m.expiry_date,
        alert: m.is_expired ? 'EXPIRED' : m.stock === 0 ? 'OUT_OF_STOCK' : 'LOW_STOCK',
      })),
      recentRegistrations: registrations.map((u) => ({
        userId: u.id, patientId: u.patient_id, name: u.name, email: u.email, phone: u.phone, registeredAt: u.created_at,
      })),
    },
  };
}
