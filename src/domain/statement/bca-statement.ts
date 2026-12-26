import { parseCsv } from './csv';
import {
  StatementUnreadable,
  buildSection,
  collapseSpaces,
  isoDate,
  monthNumber,
} from './statement';
import type { ParsedStatement, PrintedRow, StatementFile, TextLine } from './statement';

// BCA prints amounts as 1,234,567.89. KlikBCA also leaves the commas out.
const amountPattern = /^(\d{1,3}(?:,\d{3})+|\d+)\.(\d{2})$/;

const toSen = (text: string): number | null => {
  const match = amountPattern.exec(text);
  return match ? Number(match[1].replaceAll(',', '')) * 100 + Number(match[2]) : null;
};

// Drops the channel codes, the repeated amount and the padding from a
// description: "TRSF E-BANKING DB 2010/FTSCY/WS95011 72000.00 CV MAJU".
const cleanDescription = (text: string) =>
  collapseSpaces(
    text
      .replaceAll(/\b\d{4}\/[A-Z]{3,}\/[A-Z0-9]+/g, ' ')
      .replaceAll(/(?<!\S)\d+\.\d{2}(?!\S)/g, ' '),
  );

const referenceOf = (date: string, sen: number, balanceSen: number) =>
  `${date}|${sen}|${balanceSen}`;

type UnreferencedRow = Omit<PrintedRow, 'reference'>;

// The CSV and the PDF describe a row differently, but agree on its date, amount
// and running balance. The PDF prints the balance once a day, so it is derived.
const withReferences = (
  rows: ReadonlyArray<UnreferencedRow>,
  openingSen: number,
): ReadonlyArray<PrintedRow> => {
  let running = openingSen;
  return rows.map((row) => {
    running += row.sen;
    return { ...row, reference: referenceOf(row.date, row.sen, running) };
  });
};

const sectionOf = (input: {
  readonly rows: ReadonlyArray<UnreferencedRow>;
  readonly accountNumber: string | null;
  readonly openingSen: number | null;
  readonly closingSen: number | null;
}) => {
  const [first] = input.rows;
  const opening =
    input.openingSen ??
    (first !== undefined && first.balanceSen !== null ? first.balanceSen - first.sen : null);
  if (opening === null) {
    throw new StatementUnreadable('This file does not show the opening balance (Saldo Awal).');
  }
  return buildSection({
    name: null,
    accountNumber: input.accountNumber,
    rows: withReferences(input.rows, opening),
    openingSen: opening,
    closingSen: input.closingSen,
    tolerance: 0,
  });
};

const requireRupiah = (currency: string | undefined) => {
  if (currency && !/^(IDR|RP)/i.test(currency.trim())) {
    throw new StatementUnreadable('Finn can only import BCA accounts in rupiah.');
  }
};

// A statement prints days as DD/MM. Its period gives the year, and can run
// from one year into the next.
const readDay = (
  text: string,
  period: { readonly from: string; readonly to: string } | null,
): string | null => {
  const match = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/.exec(text);
  if (!match) {
    return null;
  }
  const [day, month] = [Number(match[1]), Number(match[2])];
  if (match[3]) {
    return isoDate(Number(match[3]), month, day);
  }
  if (!period) {
    return null;
  }
  const toYear = Number(period.to.slice(0, 4));
  const inLastYear = isoDate(toYear, month, day);
  return inLastYear !== null && inLastYear <= period.to
    ? inLastYear
    : isoDate(toYear - 1, month, day);
};

// KlikBCA marks a cell as text with a leading quote: '01/11.
const cleanCell = (cell: string | undefined) => (cell ?? '').trim().replace(/^'/, '').trim();

// Reads "Saldo Awal : 1,000.00" from one cell, or from cells split at the
// colon or equals sign.
const readLabel = (cells: ReadonlyArray<string>, label: RegExp): string | undefined => {
  if (!label.test(cells[0] ?? '')) {
    return undefined;
  }
  return collapseSpaces(cells.join(' ').replace(label, '')).replace(/^[:=\s]+/, '');
};

const labelled = (rows: ReadonlyArray<ReadonlyArray<string>>, label: RegExp) => {
  for (const row of rows) {
    const value = readLabel(row, label);
    if (value !== undefined) {
      return value;
    }
  }
  return undefined;
};

const parseBcaCsv = (text: string): ParsedStatement => {
  const rows = parseCsv(text).map((row) => row.map(cleanCell));
  const headerAt = rows.findIndex(
    (row) => /^tanggal/i.test(row[0] ?? '') && row.some((cell) => /^jumlah$/i.test(cell)),
  );
  if (headerAt === -1) {
    throw new StatementUnreadable('This is not a BCA "Mutasi Rekening" file.');
  }
  const header = rows[headerAt];
  const amountAt = header.findIndex((cell) => /^jumlah$/i.test(cell));
  const balanceAt = header.findIndex((cell) => /^saldo$/i.test(cell));
  const intro = rows.slice(0, headerAt);
  requireRupiah(labelled(intro, /^(kode )?mata uang/i));

  const periodText = labelled(intro, /^periode/i) ?? '';
  const [from, to] = [...periodText.matchAll(/\d{1,2}\/\d{1,2}\/\d{4}/g)].map(([day]) =>
    readDay(day, null),
  );
  const period = from && to ? { from, to } : null;

  const printed: Array<UnreferencedRow> = [];
  let pendingCount = 0;
  const footer: Array<ReadonlyArray<string>> = [];
  for (const cells of rows.slice(headerAt + 1)) {
    if (cells.every((cell) => cell === '')) {
      continue;
    }
    if (/^(saldo|mutasi|kredit|debet)/i.test(cells[0])) {
      footer.push(cells);
      continue;
    }
    if (/^pend$/i.test(cells[0])) {
      pendingCount += 1;
      continue;
    }
    // An unquoted comma in the description shifts the columns after it.
    const filled = cells.reduce((last, cell, index) => (cell === '' ? last : index + 1), 0);
    const shift = Math.max(0, filled - header.length);
    const amountText = `${cells[amountAt + shift] ?? ''} ${
      balanceAt === amountAt + 1 ? '' : (cells[amountAt + 1 + shift] ?? '')
    }`;
    const amount = /^(\S+) (DB|CR)$/i.exec(collapseSpaces(amountText));
    const date = readDay(cells[0], period);
    const sen = amount ? toSen(amount[1]) : null;
    if (!amount || !date || sen === null) {
      throw new StatementUnreadable(`Finn could not read the row "${cells.join(', ')}".`);
    }
    printed.push({
      date,
      sen: amount[2].toUpperCase() === 'DB' ? -sen : sen,
      balanceSen: toSen(cells[balanceAt + shift] ?? ''),
      // The branch sits between the description and the amount.
      description: cleanDescription(cells.slice(1, amountAt - 1 + shift).join(', ')),
    });
  }

  const closing = toSen(labelled(footer, /^saldo akhir/i) ?? '');
  return {
    pendingCount,
    sections: [
      sectionOf({
        rows: printed,
        accountNumber: labelled(intro, /^no\.? ?rekening/i)?.replaceAll(/\D/g, '') || null,
        openingSen: toSen(labelled(footer, /^saldo awal/i) ?? ''),
        // KlikBCA counts pending rows in the closing balance.
        closingSen: pendingCount > 0 ? null : closing,
      }),
    ],
  };
};

const isTableHeader = (line: TextLine) => /^TANGGAL KETERANGAN\b.*\bSALDO$/i.test(line.text);

const pdfAmount = /^(\d{1,3}(?:,\d{3})*\.\d{2})(?: (DB|CR))?$/;

// The e-Statement ("Rekening Tahapan"): TANGGAL | KETERANGAN | CBG | MUTASI |
// SALDO. A debit has DB after its amount. A row's description runs over
// several lines, and only the last row of a day shows the balance.
const parseBcaPdf = (pages: ReadonlyArray<ReadonlyArray<TextLine>>): ParsedStatement => {
  const all = pages.flat();
  const find = (pattern: RegExp) => {
    for (const line of all) {
      const match = pattern.exec(line.text);
      if (match) {
        return match;
      }
    }
    return null;
  };
  const period = find(/\bPERIODE ?: ?([A-Z]+) (\d{4})\b/i);
  const month = period && monthNumber(period[1]);
  if (!period || !month || !all.some(isTableHeader)) {
    throw new StatementUnreadable('This is not a BCA savings or current account e-Statement.');
  }
  requireRupiah(find(/\bMATA UANG ?: ?([A-Z]+)/i)?.[1]);
  const year = Number(period[2]);

  type Draft = {
    date: string;
    sen: number | null;
    balanceSen: number | null;
    words: Array<string>;
  };
  const drafts: Array<Draft> = [];
  let openingSen: number | null = null;
  let closingSen: number | null = null;

  for (const page of pages) {
    const headerAt = page.findIndex(isTableHeader);
    if (headerAt === -1) {
      continue;
    }
    const headerX = (label: RegExp, fallback: number) =>
      page[headerAt].pieces.find((piece) => label.test(piece.text))?.x ?? fallback;
    const descriptionX = headerX(/^KETERANGAN/i, 90);
    const branchX = headerX(/^CBG/i, 290);
    for (const line of page.slice(headerAt + 1)) {
      const summary = /^(SALDO AWAL|SALDO AKHIR|MUTASI CR|MUTASI DB) ?: ?([\d,.]+)/i.exec(
        line.text,
      );
      if (summary) {
        const sen = toSen(summary[2]);
        if (/AWAL/i.test(summary[1])) {
          openingSen = sen;
        } else if (/AKHIR/i.test(summary[1])) {
          closingSen = sen;
        }
        continue;
      }
      if (/bersambung ke halaman/i.test(line.text) || closingSen !== null) {
        break;
      }

      const amounts = line.pieces.flatMap((piece) => {
        const match = piece.x > branchX ? pdfAmount.exec(piece.text) : null;
        return match ? [{ sen: toSen(match[1]) ?? 0, debit: match[2] === 'DB' }] : [];
      });
      const [first, ...rest] = line.pieces;
      const day = /^(\d{2})\/(\d{2})\b/.exec(first.text);
      const startsRow = day !== null && Number(day[2]) === month && first.x < descriptionX - 5;
      const dayText = startsRow ? first.text.slice(5).trim() : first.text;
      const words = [{ x: first.x, text: dayText }, ...rest].flatMap((piece) =>
        piece.x < branchX - 5 && piece.text !== '' ? [piece.text] : [],
      );

      if (startsRow) {
        if (/^SALDO AWAL$/i.test(words.join(' '))) {
          openingSen = amounts[0]?.sen ?? openingSen;
          continue;
        }
        const date = isoDate(year, month, Number(day[1]));
        if (date) {
          drafts.push({ date, sen: null, balanceSen: null, words: [] });
        }
      }
      const current = drafts.at(-1);
      if (!current) {
        continue;
      }
      current.words.push(...words);
      const [amount, balance] = amounts;
      if (amount && current.sen === null) {
        const debit =
          amount.debit || line.pieces.some((piece) => piece.x > branchX && piece.text === 'DB');
        current.sen = debit ? -amount.sen : amount.sen;
        current.balanceSen = balance?.sen ?? null;
      }
    }
  }

  const rows = drafts.map(({ sen, words, ...row }): UnreferencedRow => {
    if (sen === null) {
      throw new StatementUnreadable(`Finn could not read a row dated ${row.date}.`);
    }
    return { ...row, sen, description: cleanDescription(words.join(' ')) };
  });
  return {
    pendingCount: 0,
    sections: [
      sectionOf({
        rows,
        accountNumber: find(/\bNO\. ?REKENING ?: ?(\d+)/i)?.[1] ?? null,
        openingSen,
        closingSen,
      }),
    ],
  };
};

export const parseBcaStatement = (file: StatementFile): ParsedStatement =>
  file.kind === 'csv' ? parseBcaCsv(file.text) : parseBcaPdf(file.pages);
