import {
  StatementUnreadable,
  buildSection,
  collapseSpaces,
  isoDate,
  monthNumber,
} from './statement';
import type { ParsedStatement, PrintedRow, StatementFile, TextLine, TextPiece } from './statement';

// Jago prints amounts as 1.234.567,89 and often leaves the sen out.
const toSen = (text: string): number | null => {
  const match = /^([+-]?)(\d{1,3}(?:\.\d{3})*)(?:,(\d{1,2}))?$/.exec(text);
  if (!match) {
    return null;
  }
  const sen = Number(match[2].replaceAll('.', '')) * 100 + Number((match[3] ?? '').padEnd(2, '0'));
  return match[1] === '-' ? -sen : sen;
};

// Each file is in the language the app was set to.
const tableHeader = /^(Tanggal & Waktu|Date & Time)\b/i;
const pocketStart = /\b(Saldo Sebelumnya|Previous Balance)\b/i;
const pocketEnd = /\b(Saldo Akhir|Closing Balance)\b/i;
const pocketId = /^(?:ID Kantong|Pocket ID)\s*(\d+)/i;
const pocketCurrency = /\b(?:Mata Uang Dalam|Currency In) ([A-Z]{3})\b/i;
const amountAtEnd = /^(.*?)\s*([+-]\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?)(?:\s+(\d[\d.,]*))?$/;

// Text that Jago prints around the tables.
const pageChrome =
  /^(PT Bank Jago|and also a member|also a member|merupakan peserta|www\.jago\.com|Laporan Keuangan Bulanan|Monthly Statements?\b|Pockets Transactions( History)?$|Pockets Transactions History\b|Disclaimer|INFO PENTING|IMPORTANT INFO)|\b(Halaman|Page) \d+ (dari|of) \d+/i;

type Draft = {
  readonly date: string;
  time: string;
  source: Array<string>;
  details: Array<string>;
  notes: Array<string>;
  sen: number | null;
  balance: string | null;
};

type Pocket = {
  name: string | null;
  accountNumber: string | null;
  openingSen: number | null;
  closingSen: number | null;
  currency: string;
  drafts: Array<Draft>;
};

const newPocket = (): Pocket => ({
  name: null,
  accountNumber: null,
  openingSen: null,
  closingSen: null,
  currency: 'IDR',
  drafts: [],
});

type Columns = { source: number; details: number; notes: number };

const readColumns = (header: TextLine): Columns => {
  const at = (label: RegExp, fallback: number) =>
    header.pieces.find((piece) => label.test(piece.text))?.x ?? fallback;
  return {
    source: at(/^(Sumber|Source)/i, 100),
    details: at(/^(Rincian|Transaction Details)/i, 190),
    notes: at(/^(Catatan|Notes)/i, 280),
  };
};

const readDate = (text: string): string | null => {
  const match = /^(\d{1,2}) ([A-Za-z]{3,}) (\d{4})$/.exec(text);
  const month = match && monthNumber(match[2]);
  return match && month ? isoDate(Number(match[3]), month, Number(match[1])) : null;
};

const lastAmount = (text: string): number | null => toSen(text.split(' ').at(-1) ?? '');

// Bank references say nothing to the User, and would fill the note.
const isReference = (text: string) =>
  /ID#|#ID/.test(text) || /^[A-Za-z0-9-]*\d[A-Za-z0-9-]{13,}$/.test(text) || text === '-';

const addPiece = (row: Draft, piece: TextPiece, columns: Columns) => {
  const { x, text } = piece;
  if (x < columns.source - 5) {
    const time = /^(\d{2})[.:](\d{2})$/.exec(text);
    if (time && row.time === '') {
      row.time = `${time[1]}:${time[2]}`;
    }
    return;
  }
  if (x < columns.details - 5) {
    row.source.push(text);
    return;
  }
  if (x < columns.notes - 5) {
    row.details.push(text);
    return;
  }
  // The amount and the balance are right-aligned past the notes, and a long
  // note can run into them.
  const amount = amountAtEnd.exec(text);
  if (amount && row.sen === null) {
    row.sen = toSen(amount[2]);
    row.balance = amount[3] ?? null;
    row.notes.push(amount[1]);
  } else if (row.sen !== null && row.balance === null && toSen(text) !== null) {
    row.balance = text;
  } else {
    row.notes.push(text);
  }
};

const describe = (row: Draft) => {
  const parts = [row.source, row.details, row.notes].map((texts) =>
    collapseSpaces(texts.filter((text) => !isReference(text)).join(' ')),
  );
  return [...new Set(parts.filter((part) => part !== ''))].join(' · ');
};

const toPrintedRow = (row: Draft): PrintedRow => {
  if (row.sen === null) {
    throw new StatementUnreadable(`Finn could not read a row dated ${row.date}.`);
  }
  return {
    date: row.date,
    sen: row.sen,
    balanceSen: row.balance === null ? null : toSen(row.balance),
    description: describe(row),
    // The monthly statement and the Pocket history differ in their balances'
    // sen, so the time identifies the row instead.
    reference: `${row.date}T${row.time}|${Math.trunc(row.sen / 100)}`,
  };
};

// Reads both files Jago offers. The monthly statement ("Laporan Keuangan
// Bulanan") has a section for each Jago Pocket with its opening and closing
// balance. The history ("Pockets Transactions History") has one Pocket.
export const parseJagoStatement = (file: StatementFile): ParsedStatement => {
  const lines = file.kind === 'pdf' ? file.pages.flat() : [];
  if (
    !lines.some((line) => /jago/i.test(line.text)) ||
    !lines.some((l) => tableHeader.test(l.text))
  ) {
    throw new StatementUnreadable('This is not a Jago statement or transaction history.');
  }

  const pockets: Array<Pocket> = [];
  let pocket = newPocket();
  let columns: Columns | null = null;
  let inTable = false;
  let lastText = '';

  for (const line of lines) {
    const { text, pieces } = line;
    if (tableHeader.test(text)) {
      columns = readColumns(line);
      inTable = true;
      continue;
    }
    if (pageChrome.test(text)) {
      continue;
    }
    if (pocketStart.test(text)) {
      pockets.push(pocket);
      pocket = newPocket();
      inTable = false;
      pocket.openingSen = lastAmount(text);
      const name = pieces[0].text;
      pocket.name = pocketStart.test(name) ? lastText || null : name;
      continue;
    }
    if (!inTable || !columns) {
      const id = pocketId.exec(text);
      if (id) {
        pocket.accountNumber = id[1];
      } else if (pocket.accountNumber === null) {
        // The history names its Pocket and number on one line above the table.
        const heading = /^(.+?)(?: \/)? (\d{10,})$/.exec(pieces[0].text);
        if (heading) {
          pocket.name = heading[1];
          pocket.accountNumber = heading[2];
        }
      }
      if (pocketEnd.test(text)) {
        pocket.closingSen = lastAmount(text);
      }
      pocket.currency = pocketCurrency.exec(text)?.[1].toUpperCase() ?? pocket.currency;
      lastText = pieces[0].text;
      continue;
    }

    const { source } = columns;
    const date = pieces[0].x < source - 5 ? readDate(pieces[0].text) : null;
    if (date) {
      pocket.drafts.push({
        date,
        time: '',
        source: [],
        details: [],
        notes: [],
        sen: null,
        balance: null,
      });
    }
    // The history prints a heading such as "Mei 2026" above each month.
    const isMonthHeading = pieces.length === 1 && /^[A-Za-z]+ \d{4}$/.test(text);
    const row = pocket.drafts.at(-1);
    if (row && !isMonthHeading) {
      for (const piece of date ? pieces.slice(1) : pieces) {
        addPiece(row, piece, columns);
      }
    }
    lastText = pieces[0].text;
  }
  pockets.push(pocket);

  const withRows = pockets.filter((p) => p.drafts.length > 0);
  const inRupiah = withRows.filter((p) => p.currency === 'IDR');
  if (withRows.length > 0 && inRupiah.length === 0) {
    throw new StatementUnreadable('Finn can only import Jago Pockets in rupiah.');
  }
  return {
    pendingCount: 0,
    sections: inRupiah.map(({ drafts, name, accountNumber, openingSen, closingSen }) =>
      buildSection({
        name,
        accountNumber,
        rows: drafts.map(toPrintedRow),
        openingSen,
        closingSen,
        // Printed amounts and balances can each be up to a rupiah short.
        tolerance: 200,
      }),
    ),
  };
};
