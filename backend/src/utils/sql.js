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

// For ILIKE searches: treat % and _ typed by the user as normal characters,
// not as wildcards. "50%" should search for "50%", not "50 followed by anything".
export function escapeLike(text) {
  return String(text).replace(/[\\%_]/g, (ch) => `\\${ch}`);
}
