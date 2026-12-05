// The database uses snake_case (created_at), JavaScript/JSON uses camelCase
// (createdAt). These helpers convert between the two.

const toCamel = (key) => key.replace(/_([a-z0-9])/g, (_, ch) => ch.toUpperCase());

// { created_at: 'x', doctor_id: 1 }  ->  { createdAt: 'x', doctorId: 1 }
export function camelizeRow(row) {
  if (!row) return row;
  const out = {};
  for (const [key, value] of Object.entries(row)) out[toCamel(key)] = value;
  return out;
}

export const camelizeRows = (rows) => rows.map(camelizeRow);
