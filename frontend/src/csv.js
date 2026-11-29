// Small helpers for building CSV files that open correctly in Excel,
// Google Sheets and LibreOffice.

// Convert one value into a safe CSV cell.
//   - null and undefined become empty cells
//   - quotes, commas and line breaks are escaped
//   - for free-text columns, a leading = + - @ (or tab/return) gets a
//     leading apostrophe, so a spreadsheet cannot run it as a formula
export function csvCell(value, { text = false } = {}) {
  if (value === null || value === undefined) return "";

  let cell = String(value);

  if (text && /^[=+\-@\t\r]/.test(cell)) {
    cell = `'${cell}`;
  }

  if (/[",\r\n]/.test(cell)) {
    cell = `"${cell.replace(/"/g, '""')}"`;
  }

  return cell;
}

// columns: [{ key, header, text? }]   rows: array of plain objects
export function buildCsv(columns, rows) {
  const lines = [columns.map((column) => csvCell(column.header)).join(",")];

  rows.forEach((row) => {
    lines.push(
      columns
        .map((column) => csvCell(row[column.key], { text: column.text }))
        .join(",")
    );
  });

  // The byte-order mark makes Excel read the file as UTF-8.
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

// Start a browser download of a CSV string.
export function downloadCsv(filename, csv) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}
