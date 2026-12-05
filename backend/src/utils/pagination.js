// Helpers for R10: "All list APIs support pagination".
//
// Request:   GET /api/doctors?page=2&limit=10
// Response:  { data: [...], meta: { page: 2, limit: 10, total: 37, totalPages: 4 } }

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

export function getPagination(queryParams = {}) {
  const page = Math.max(1, parseInt(queryParams.page, 10) || 1);
  const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(queryParams.limit, 10) || DEFAULT_LIMIT));
  const offset = (page - 1) * limit; // page 2, limit 10 -> skip the first 10 rows
  return { page, limit, offset };
}

export function buildMeta({ page, limit }, total) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}
