// Splits CSV text into rows of cells, reading quoted cells as RFC 4180 does.
export const parseCsv = (text: string): ReadonlyArray<ReadonlyArray<string>> => {
  const source = text.replace(/^\uFEFF/, '');
  const count = (char: string) => source.split(char).length;
  const delimiter = count(';') > count(',') ? ';' : ',';
  const rows: Array<Array<string>> = [];
  let row: Array<string> = [];
  let cell = '';
  let quoted = false;
  const endRow = () => {
    row.push(cell);
    rows.push(row);
    row = [];
    cell = '';
  };
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char !== '"') {
        cell += char;
      } else if (source[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = false;
      }
    } else if (char === '"' && cell === '') {
      quoted = true;
    } else if (char === delimiter) {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      endRow();
    } else if (char !== '\r') {
      cell += char;
    }
  }
  endRow();
  return rows;
};
