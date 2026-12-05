// Pharmacy medicine master: list/search, alerts, CRUD, restock, soft delete.
import { query } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { escapeLike, buildUpdate } from '../../utils/sql.js';
import { getPagination, buildMeta } from '../../utils/pagination.js';
import { LOW_STOCK_THRESHOLD } from '../../config/constants.js';

const STAFF = ['PHARMACIST', 'ADMIN'];
const EXPIRING_SOON_DAYS = 30;

// Flags computed by the DB so "today" uses the hospital timezone
const SELECT_MEDICINE = `
  SELECT m.id, m.name, m.category, m.description, m.price, m.stock, m.expiry_date, m.is_active,
         m.created_at, m.updated_at,
         (m.expiry_date < CURRENT_DATE)                                        AS is_expired,
         (m.expiry_date >= CURRENT_DATE
          AND m.expiry_date < CURRENT_DATE + ${EXPIRING_SOON_DAYS})            AS is_expiring_soon,
         (m.stock = 0)                                                         AS is_out_of_stock,
         (m.stock > 0 AND m.stock < ${LOW_STOCK_THRESHOLD})                    AS is_low_stock
    FROM medicines m`;

export function toMedicine(r) {
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    description: r.description,
    price: r.price,
    stock: r.stock,
    expiryDate: r.expiry_date,
    isActive: r.is_active,
    isExpired: r.is_expired,
    isExpiringSoon: r.is_expiring_soon,
    isOutOfStock: r.is_out_of_stock,
    isLowStock: r.is_low_stock,
    // Can a patient order it right now? (R4 out of stock, R8 expired)
    canOrder: r.is_active && !r.is_expired && r.stock > 0,
  };
}

const SORTS = {
  name: 'm.name ASC',
  price_low: 'm.price ASC, m.name',
  price_high: 'm.price DESC, m.name',
  stock_low: 'm.stock ASC, m.name',
  expiry: 'm.expiry_date ASC, m.name',
};

// ---------------------------------------------------------------------
// GET /api/medicines
// ---------------------------------------------------------------------
export async function listMedicines(user, q) {
  const where = [];
  const params = [];
  const param = (v) => {
    params.push(v);
    return `$${params.length}`;
  };

  // Soft-deleted medicines are visible only to staff who ask for them
  if (!(q.includeInactive && STAFF.includes(user.role))) where.push('m.is_active = TRUE');

  if (q.search) {
    const like = param(`%${escapeLike(q.search)}%`);
    where.push(`(m.name ILIKE ${like} OR m.category ILIKE ${like} OR m.description ILIKE ${like})`);
  }
  if (q.category) where.push(`m.category ILIKE ${param(escapeLike(q.category))}`);

  const stockFilters = {
    in_stock: 'm.stock > 0 AND m.expiry_date >= CURRENT_DATE',
    low_stock: `m.stock > 0 AND m.stock < ${LOW_STOCK_THRESHOLD}`,
    out_of_stock: 'm.stock = 0',
    expired: 'm.expiry_date < CURRENT_DATE',
    expiring_soon: `m.expiry_date >= CURRENT_DATE AND m.expiry_date < CURRENT_DATE + ${EXPIRING_SOON_DAYS}`,
  };
  if (q.stockStatus) where.push(`(${stockFilters[q.stockStatus]})`);

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const pg = getPagination(q);

  const total = (await query(`SELECT COUNT(*)::INT AS total FROM medicines m ${whereSql}`, params)).rows[0].total;
  const { rows } = await query(
    `${SELECT_MEDICINE} ${whereSql} ORDER BY ${SORTS[q.sort]}, m.id LIMIT ${param(pg.limit)} OFFSET ${param(pg.offset)}`,
    params
  );
  return { medicines: rows.map(toMedicine), meta: buildMeta(pg, total) };
}

export async function listCategories() {
  const { rows } = await query(
    `SELECT category AS name, COUNT(*)::INT AS medicine_count
       FROM medicines WHERE is_active GROUP BY category ORDER BY category`
  );
  return rows.map((r) => ({ name: r.name, medicineCount: r.medicine_count }));
}

// ---------------------------------------------------------------------
// GET /api/medicines/alerts - for the pharmacist / admin alert panel
// ---------------------------------------------------------------------
export async function getAlerts() {
  const { rows } = await query(`${SELECT_MEDICINE} WHERE m.is_active ORDER BY m.stock, m.expiry_date`);
  const meds = rows.map(toMedicine);
  const lowStock = meds.filter((m) => m.isLowStock);
  const outOfStock = meds.filter((m) => m.isOutOfStock);
  const expired = meds.filter((m) => m.isExpired);
  const expiringSoon = meds.filter((m) => m.isExpiringSoon);
  return {
    counts: {
      lowStock: lowStock.length,
      outOfStock: outOfStock.length,
      expired: expired.length,
      expiringSoon: expiringSoon.length,
    },
    lowStock,
    outOfStock,
    expired,       // R8: warn the pharmacist - these cannot be ordered
    expiringSoon,
    lowStockThreshold: LOW_STOCK_THRESHOLD,
  };
}

// ---------------------------------------------------------------------
// GET /api/medicines/:id
// ---------------------------------------------------------------------
export async function getMedicine(id, user) {
  const { rows } = await query(`${SELECT_MEDICINE} WHERE m.id = $1`, [id]);
  const med = rows[0];
  if (!med || (!med.is_active && !STAFF.includes(user.role))) throw AppError.notFound('Medicine not found');
  return toMedicine(med);
}

async function assertNameFree(name, exceptId = 0) {
  const { rows } = await query(
    'SELECT id FROM medicines WHERE LOWER(name) = LOWER($1) AND is_active AND id <> $2',
    [name, exceptId]
  );
  if (rows[0]) throw AppError.conflict(`A medicine named "${name}" already exists`);
}

// ---------------------------------------------------------------------
// POST /api/medicines
// ---------------------------------------------------------------------
export async function createMedicine(data, user) {
  await assertNameFree(data.name);
  const { rows } = await query('SELECT $1::DATE < CURRENT_DATE AS past', [data.expiryDate]);
  if (rows[0].past) throw AppError.badRequest('Expiry date cannot be in the past');

  const result = await query(
    `INSERT INTO medicines (name, category, description, price, stock, expiry_date)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [data.name, data.category, data.description ?? null, data.price, data.stock, data.expiryDate]
  );
  return getMedicine(result.rows[0].id, user);
}

// ---------------------------------------------------------------------
// PATCH /api/medicines/:id
// ---------------------------------------------------------------------
const COLUMNS = {
  name: 'name',
  category: 'category',
  description: 'description',
  price: 'price',
  stock: 'stock',
  expiryDate: 'expiry_date',
  isActive: 'is_active',
};

export async function updateMedicine(id, data, user) {
  const current = await getMedicine(id, user); // 404 if missing
  // Renaming, or restoring a deleted one: the name must not clash with an
  // active medicine (someone may have re-added it while it was deleted).
  const willBeActive = data.isActive ?? current.isActive;
  if (willBeActive && (data.name || !current.isActive)) await assertNameFree(data.name ?? current.name, id);

  const { setClause, values } = buildUpdate(data, COLUMNS);
  await query(`UPDATE medicines SET ${setClause} WHERE id = $${values.length + 1}`, [...values, id]);
  return getMedicine(id, user);
}

// ---------------------------------------------------------------------
// POST /api/medicines/:id/restock - add stock atomically
// "stock = stock + $1" is done by the DB in one step, so two pharmacists
// restocking at the same time can't overwrite each other's numbers.
// ---------------------------------------------------------------------
export async function restockMedicine(id, quantity, user) {
  const { rowCount } = await query(
    'UPDATE medicines SET stock = stock + $1 WHERE id = $2 AND is_active',
    [quantity, id]
  );
  if (!rowCount) throw AppError.notFound('Medicine not found');
  return getMedicine(id, user);
}

// ---------------------------------------------------------------------
// DELETE /api/medicines/:id - SOFT delete
// The row stays because old prescriptions and orders point to it.
// ---------------------------------------------------------------------
export async function deleteMedicine(id) {
  const { rowCount } = await query(
    'UPDATE medicines SET is_active = FALSE WHERE id = $1 AND is_active',
    [id]
  );
  if (!rowCount) throw AppError.notFound('Medicine not found or already deleted');
}
