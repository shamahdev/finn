import { describe, expect, it } from 'vitest';

import type { StatementFile } from './statement';
import {
  bcaCsv,
  bcaPdfPages,
  jagoHistoryPages,
  jagoMonthlyPages,
  pdfOf,
} from './statement-fixtures';
import { statementImporterFor } from './statement-importers';

const parse = (preset: 'bca' | 'jago', file: StatementFile) => {
  const importer = statementImporterFor({ preset, currency: 'IDR' });
  if (!importer) {
    throw new Error(`No importer for ${preset}`);
  }
  return importer.parse(file);
};
const csv = (text: string): StatementFile => ({ kind: 'csv', text });
const amountsOf = (rows: ReadonlyArray<{ date: string; amount: number; description: string }>) =>
  rows.map((row) => [row.date, row.amount, row.description]);

describe('statementImporterFor', () => {
  it('offers an importer only for a rupiah Account of a supported bank', () => {
    expect(statementImporterFor({ preset: 'bca', currency: 'USD' })).toBeNull();
    expect(statementImporterFor({ preset: 'gopay', currency: 'IDR' })).toBeNull();
    expect(statementImporterFor({ preset: null, currency: 'IDR' })).toBeNull();
  });
});

describe('BCA', () => {
  it('reads the Mutasi Rekening CSV across a new year and leaves out pending rows', () => {
    const { sections, pendingCount } = parse('bca', csv(bcaCsv));

    expect(pendingCount).toBe(1);
    expect(sections).toMatchObject([{ accountNumber: '1234567890', closingBalance: 878_988 }]);
    expect(amountsOf(sections[0].rows)).toEqual([
      ['2026-12-20', -72_000, 'TRSF E-BANKING DB CV MAJU JAYA'],
      ['2026-12-31', 1235, 'BUNGA'],
      ['2026-12-31', -247, 'PAJAK BUNGA'],
      ['2027-01-02', -50_000, 'KARTU DEBIT INDOMARET, BANDUNG'],
    ]);
  });

  it('reads the layout with DB and CR beside the amount, and one with equals signs', () => {
    const joined = `Informasi Rekening - Mutasi Rekening, , , ,
No. rekening : 1111111111,,,,
Periode : 01/03/2026 - 31/03/2026,,,,
Kode Mata Uang : Rp,,,,
Tanggal Transaksi,Keterangan,Cabang,Jumlah,Saldo
02/03/2026,SETORAN TUNAI,0310,"100,000.00 CR","300,000.00"
"Saldo Awal : 200,000.00",,,,
"Saldo Akhir : 300,000.00",,,,`;
    const equals = `No. Rekening;=;'1111111111
Mata Uang;=;IDR
Tanggal;Keterangan;Cabang;Jumlah;;Saldo
'02/03/2026;SETORAN TUNAI;'0310;100000.00;CR;300000.00
Saldo Awal;=;200000.00
Kredit;=;100000.00
Debet;=;0.00
Saldo Akhir;=;300000.00`;

    const [first, second] = [joined, equals].map((text) => parse('bca', csv(text)));

    expect(first).toEqual(second);
    expect(amountsOf(first.sections[0].rows)).toEqual([['2026-03-02', 100_000, 'SETORAN TUNAI']]);
  });

  it('gives a row the same key in the CSV and in the e-Statement PDF', () => {
    const [fromPdf] = parse('bca', pdfOf(bcaPdfPages)).sections;
    const [fromCsv] = parse('bca', csv(bcaCsv)).sections;

    expect(fromPdf).toMatchObject({ accountNumber: '1234567890', closingBalance: 928_988 });
    expect(fromPdf.rows).toEqual(fromCsv.rows.slice(0, 3));
  });

  it('refuses a file whose amounts and balances disagree, and one with a missing row', () => {
    const wrongAmount = bcaCsv.replace('"72,000.00",DB', '"27,000.00",DB');
    const missingRow = bcaCsv.replace(/^'31\/12,'BUNGA.*\n/m, '');

    expect(() => parse('bca', csv(wrongAmount))).toThrow('do not add up');
    expect(() => parse('bca', csv(missingRow))).toThrow('do not add up');
  });

  it('refuses another file and another currency', () => {
    expect(() => parse('bca', csv('a,b\n1,2'))).toThrow('not a BCA');
    expect(() => parse('bca', csv(bcaCsv.replace('IDR', 'USD')))).toThrow('in rupiah');
  });
});

describe('Jago', () => {
  it('reads every Pocket of a monthly statement', () => {
    const { sections } = parse('jago', pdfOf(jagoMonthlyPages));

    expect(sections).toMatchObject([
      { name: 'Kantong Utama', accountNumber: '102000005678', closingBalance: 76_013 },
      { name: 'Dana Darurat', accountNumber: '109000003928', closingBalance: 400_000 },
    ]);
    expect(amountsOf(sections[0].rows)).toEqual([
      ['2026-09-02', 500_000, 'BUDI SANTOSO BCA 1234567890 · Transfer Masuk'],
      ['2026-09-02', -400_000, 'Dana Darurat Pindah uang antar Kantong · Tambah Uang Kantong'],
      ['2026-09-05', -25_000, 'Toko Kopi Contoh · Pembayaran QRIS · Kopi susu'],
      ['2026-09-28', 15, 'Bunga Kantong Utama · Bunga'],
      ['2026-09-28', -3, 'Pajak Bunga Kantong Utama · Pajak Bunga'],
    ]);
    expect(amountsOf(sections[1].rows)).toEqual([
      ['2026-09-02', 400_000, 'Kantong Utama · Pindah uang antar Kantong'],
    ]);
  });

  it('reads the history of one Pocket, with the same keys as the monthly statement', () => {
    const [history] = parse('jago', pdfOf(jagoHistoryPages)).sections;
    const [monthly] = parse('jago', pdfOf(jagoMonthlyPages)).sections;

    expect(history).toMatchObject({
      name: 'Main Pocket',
      accountNumber: '102000005678',
      closingBalance: 51_001,
    });
    expect(amountsOf(history.rows)).toEqual([
      ['2026-09-05', -25_000, 'Toko Kopi Contoh · QRIS Payment · Kopi susu'],
      ['2026-10-01', -25_000, 'PLN · Bill Payment · Listrik'],
    ]);
    expect(history.rows[0].key).toBe(monthly.rows[2].key);
  });

  it('refuses a statement with a row missing, and a file from another bank', () => {
    const withoutCoffee = jagoMonthlyPages.map((page) => page.filter(({ y }) => y !== 494));

    expect(() => parse('jago', pdfOf(withoutCoffee))).toThrow('do not add up');
    expect(() => parse('jago', pdfOf(bcaPdfPages))).toThrow('not a Jago');
  });
});
