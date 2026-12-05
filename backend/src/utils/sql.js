// Builds the SET part of an UPDATE from only the fields that were sent.
//
//   buildUpdate({ name: 'Priya', phone: undefined }, { name: 'name', phone: 'phone' })
//   -> { setClause: 'name = $1', values: ['Priya'] }
//
// Column names come ONLY from the whitelist (columnMap), never from user
// input, so this is safe from SQL injection. Values always go through $n params.
export function buildUpdate(data, columnMap, startIndex = 1) {
  const sets = [];
  const values = [];
  for (const [field, column] of Object.entries(columnMap)) {
    if (data[field] !== undefined) {
      values.push(data[field]);
      sets.push(`${column} = $${startIndex + values.length - 1}`);
    }
  }
  return { setClause: sets.join(', '), values };
}
