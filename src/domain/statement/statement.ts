// Plain helpers with no Effect import, so the browser can read a file without
// sending it to the server (ADR 0009).

export type StatementRow = {
  // The same row has the same key in every file that lists it, so importing
  // overlapping files records it once.
  readonly key: string;
  readonly date: string;
  // The signed change to the Balance, in whole rupiah.
  readonly amount: number;
  readonly description: string;
};

// The rows of one bank account. A Jago file can hold one for each Jago Pocket.
export type StatementSection = {
  readonly name: string | null;
  readonly accountNumber: string | null;
  readonly closingBalance: number;
  readonly rows: ReadonlyArray<StatementRow>;
};

export type ParsedStatement = {
  readonly sections: ReadonlyArray<StatementSection>;
  // Rows the bank has not booked yet. They are left out, since they can change.
  readonly pendingCount: number;
};

export type TextPiece = { readonly x: number; readonly text: string };
export type TextLine = { readonly pieces: ReadonlyArray<TextPiece>; readonly text: string };

export type StatementFile =
  | { readonly kind: 'csv'; readonly text: string }
  // The lines of each page, top to bottom.
  | { readonly kind: 'pdf'; readonly pages: ReadonlyArray<ReadonlyArray<TextLine>> };

// The most rows one import records, which keeps its request to D1 under 2 MB.
export const MAX_STATEMENT_ROWS = 2000;

export class StatementUnreadable extends Error {
  override readonly name = 'StatementUnreadable';
}

const amountsDoNotAddUp =
  'The amounts in this file do not add up to its balances, so Finn cannot read it safely.';

// Text on one line of a table can sit a point or two apart.
const LINE_TOLERANCE = 3;

export const groupIntoLines = (
  pieces: ReadonlyArray<TextPiece & { readonly y: number }>,
): ReadonlyArray<TextLine> => {
  const lines: Array<{ y: number; pieces: Array<TextPiece> }> = [];
  for (const { x, y, text } of [...pieces].sort((a, b) => b.y - a.y)) {
    if (text.trim() === '') {
      continue;
    }
    const last = lines.at(-1);
    const piece = { x, text: text.trim() };
    if (last && last.y - y <= LINE_TOLERANCE) {
      last.pieces.push(piece);
    } else {
      lines.push({ y, pieces: [piece] });
    }
  }
  return lines.map((line) => {
    const sorted = line.pieces.sort((a, b) => a.x - b.x);
    return { pieces: sorted, text: collapseSpaces(sorted.map((p) => p.text).join(' ')) };
  });
};

export const collapseSpaces = (text: string) => text.replaceAll(/\s+/g, ' ').trim();

export const isoDate = (year: number, month: number, day: number): string | null => {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? date.toISOString().slice(0, 10)
    : null;
};

// English and Indonesian month names share their first three letters except
// for the ones listed twice.
const monthPrefixes = new Map(
  Object.entries({
    jan: 1,
    feb: 2,
    mar: 3,
    apr: 4,
    may: 5,
    mei: 5,
    jun: 6,
    jul: 7,
    aug: 8,
    agu: 8,
    agt: 8,
    ags: 8,
    sep: 9,
    oct: 10,
    okt: 10,
    nov: 11,
    dec: 12,
    des: 12,
  }),
);

export const monthNumber = (name: string): number | null =>
  monthPrefixes.get(name.slice(0, 3).toLowerCase()) ?? null;

// A row as the bank prints it. Amounts are in sen, a hundredth of a rupiah.
export type PrintedRow = {
  readonly date: string;
  readonly sen: number;
  readonly balanceSen: number | null;
  readonly description: string;
  readonly reference: string;
};

// Whether each printed balance follows from the one before it. `tolerance`
// allows for a bank that prints balances without their sen.
const followsBalances = (
  rows: ReadonlyArray<PrintedRow>,
  openingSen: number | null,
  tolerance: number,
) => {
  let running = openingSen;
  for (const row of rows) {
    if (running !== null) {
      running += row.sen;
      if (row.balanceSen !== null && Math.abs(running - row.balanceSen) > tolerance) {
        return false;
      }
    }
    running = row.balanceSen ?? running;
  }
  return true;
};

// Finn keeps whole rupiah. The sen that rounding drops carry over to the next
// row that has any, so they do not pile up in the Balance.
const toRupiah = (rows: ReadonlyArray<PrintedRow>) => {
  let carried = 0;
  return rows.map(({ sen }) => {
    if (sen % 100 === 0) {
      return sen / 100;
    }
    const exact = sen + carried;
    const rupiah = Math.round(exact / 100);
    carried = exact - rupiah * 100;
    return rupiah;
  });
};

// Checks a section against the balances the bank printed, and refuses it when
// they disagree: a misread row would otherwise become a wrong Transaction.
export const buildSection = (input: {
  readonly name: string | null;
  readonly accountNumber: string | null;
  readonly rows: ReadonlyArray<PrintedRow>;
  readonly openingSen: number | null;
  readonly closingSen: number | null;
  readonly tolerance: number;
}): StatementSection => {
  const { openingSen, closingSen, tolerance } = input;
  const reversed = [...input.rows].reverse();
  const rows = [input.rows, reversed].find((order) =>
    followsBalances(order, openingSen, tolerance),
  );
  if (!rows) {
    throw new StatementUnreadable(amountsDoNotAddUp);
  }
  const lastBalance = rows.reduce(
    (balance, row) => row.balanceSen ?? (balance === null ? null : balance + row.sen),
    openingSen,
  );
  if (lastBalance === null) {
    throw new StatementUnreadable('This file does not show the balance of the account.');
  }
  if (closingSen !== null && Math.abs(lastBalance - closingSen) > tolerance) {
    throw new StatementUnreadable(amountsDoNotAddUp);
  }

  const amounts = toRupiah(rows);
  const seen = new Map<string, number>();
  return {
    name: input.name,
    accountNumber: input.accountNumber,
    closingBalance: Math.round((closingSen ?? lastBalance) / 100),
    rows: rows
      .map((row, index) => {
        const count = (seen.get(row.reference) ?? 0) + 1;
        seen.set(row.reference, count);
        return {
          key: count === 1 ? row.reference : `${row.reference}#${count}`,
          date: row.date,
          amount: amounts[index],
          description: row.description.slice(0, 200).trim(),
        };
      })
      .filter((row) => row.amount !== 0),
  };
};
