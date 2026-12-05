// Turns rows into CSV text that opens cleanly in Excel / Google Sheets.
//
//   toCsv([{ id: 1, name: 'Priya' }], [{ key: 'id', label: 'ID' }, { key: 'name', label: 'Name' }])
//   -> "ID,Name\r\n1,Priya"

function cell(value) {
  if (value === null || value === undefined) return '';
  let text = value instanceof Date ? value.toISOString() : String(value);

  // CSV injection protection: a cell starting with = + - @ could be run as a
  // formula by Excel (e.g. a patient named "=HYPERLINK(...)"). Prefix with '.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;

  // Quote cells that contain a comma, quote or newline; double inner quotes
  if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv(rows, columns) {
  const header = columns.map((c) => cell(c.label)).join(',');
  const lines = rows.map((row) => columns.map((c) => cell(row[c.key])).join(','));
  // ﻿ (BOM) tells Excel the file is UTF-8, so names and ₹ show correctly
  return '﻿' + [header, ...lines].join('\r\n');
}
