/** Reads CSV as spreadsheets and banks write it: quotes, new lines inside them, and whichever of , ; or a tab it uses. */
export function readCsv(text: string): string[][] {
  const source = text
    .replace(/^\uFEFF/, '')
    .replaceAll('\r\n', '\n')
    .replaceAll('\r', '\n');
  const [first = ''] = source.split('\n', 1);
  const divider = [',', ';', '\t'].toSorted((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let isQuoted = false;
  const endCell = () => {
    row.push(cell.trim());
    cell = '';
  };
  const endRow = () => {
    endCell();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };
  for (let index = 0; index < source.length; index += 1) {
    const sign = source[index];
    if (isQuoted) {
      if (sign !== '"') cell += sign;
      else if (source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else isQuoted = false;
    } else if (sign === '"' && !cell) isQuoted = true;
    else if (sign === divider) endCell();
    else if (sign === '\n') endRow();
    else cell += sign;
  }
  endRow();
  return rows;
}

/** Writes CSV that a spreadsheet opens as text: a cell can't start a formula. */
export const writeCsv = (rows: (string | number)[][]): string =>
  `\uFEFF${rows
    .map((row) =>
      row
        .map((cell) => {
          if (typeof cell === 'number') return String(cell);
          const safe = /^[=+\-@\t]/.test(cell) ? `'${cell}` : cell;
          return /[",;\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
        })
        .join(','),
    )
    .join('\r\n')}`;
