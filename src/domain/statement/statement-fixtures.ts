import { groupIntoLines } from './statement';
import type { StatementFile } from './statement';

// Made-up statements for tests, laid out like the real ones. No name, number
// or amount belongs to anyone.

type Cells = ReadonlyArray<readonly [x: number, text: string]>;
export type PlacedText = { readonly x: number; readonly y: number; readonly text: string };

export const pageOf = (...lines: ReadonlyArray<readonly [y: number, cells: Cells]>) =>
  lines.flatMap(([y, cells]) => cells.map(([x, text]): PlacedText => ({ x, y, text })));

export const pdfOf = (pages: ReadonlyArray<ReadonlyArray<PlacedText>>): StatementFile => ({
  kind: 'pdf',
  pages: pages.map(groupIntoLines),
});

export const bcaCsv = `No. rekening : ,'1234567890
Nama : ,BUDI SANTOSO
Periode : ,20/12/2026 - 05/01/2027
Kode Mata Uang : ,IDR

Tanggal Transaksi,Keterangan,Cabang,Jumlah,,Saldo
'20/12,'TRSF E-BANKING DB 2012/FTSCY/WS95011 72000.00 CV MAJU JAYA,'0000,"72,000.00",DB,"928,000.00"
'31/12,'BUNGA,'0000,"1,234.56",CR,"929,234.56"
'31/12,'PAJAK BUNGA,'0000,246.91,DB,"928,987.65"
'02/01,'KARTU DEBIT INDOMARET, BANDUNG,'0998,"50,000.00",DB,"878,987.65"
PEND,'TARIKAN ATM,'0000,"100,000.00",DB,"778,987.65"

Saldo Awal,:,"1,000,000.00"
Mutasi Kredit,:,"1,234.56",1
Mutasi Debet,:,"222,246.91",4
Saldo Akhir,:,"778,987.65"
`;

const bcaHeader: Cells = [
  [46, 'TANGGAL'],
  [92, 'KETERANGAN'],
  [290, 'CBG'],
  [380, 'MUTASI'],
  [500, 'SALDO'],
];

// The rows of `bcaCsv` that fall in December, as its e-Statement prints them.
export const bcaPdfPages = [
  pageOf(
    [800, [[200, 'REKENING TAHAPAN']]],
    [
      780,
      [
        [46, 'BUDI SANTOSO'],
        [330, 'NO. REKENING'],
        [420, ':'],
        [430, '1234567890'],
      ],
    ],
    [
      760,
      [
        [330, 'PERIODE'],
        [420, ':'],
        [430, 'DESEMBER 2026'],
      ],
    ],
    [
      750,
      [
        [330, 'MATA UANG'],
        [420, ':'],
        [430, 'IDR'],
      ],
    ],
    [700, bcaHeader],
    [
      680,
      [
        [46, '01/12'],
        [92, 'SALDO AWAL'],
        [500, '1,000,000.00'],
      ],
    ],
    [
      660,
      [
        [46, '20/12'],
        [92, 'TRSF E-BANKING DB'],
        [196, '2012/FTSCY/WS95011'],
        [385, '72,000.00'],
        [450, 'DB'],
        [505, '928,000.00'],
      ],
    ],
    [650, [[196, '72000.00']]],
    [640, [[196, 'CV MAJU JAYA']]],
    [620, [[400, 'Bersambung ke Halaman berikut']]],
  ),
  pageOf(
    [800, [[200, 'REKENING TAHAPAN']]],
    [700, bcaHeader],
    [
      680,
      [
        [46, '31/12'],
        [92, 'BUNGA'],
        [385, '1,234.56'],
      ],
    ],
    [
      660,
      [
        [46, '31/12'],
        [92, 'PAJAK BUNGA'],
        [385, '246.91 DB'],
        [505, '928,987.65'],
      ],
    ],
    [
      600,
      [
        [92, 'SALDO AWAL'],
        [180, ':'],
        [220, '1,000,000.00'],
      ],
    ],
    [
      590,
      [
        [92, 'MUTASI CR'],
        [180, ':'],
        [220, '1,234.56'],
        [300, '1'],
      ],
    ],
    [
      580,
      [
        [92, 'MUTASI DB'],
        [180, ':'],
        [220, '72,246.91'],
        [300, '2'],
      ],
    ],
    [
      570,
      [
        [92, 'SALDO AKHIR'],
        [180, ':'],
        [220, '928,987.65'],
      ],
    ],
  ),
];

const jagoHeader: Cells = [
  [18, 'Tanggal & Waktu'],
  [101, 'Sumber/Tujuan'],
  [191, 'Rincian Transaksi'],
  [281, 'Catatan'],
  [435, 'Jumlah'],
  [525, 'Saldo'],
];

// Every Pocket for a month, with the sen left out of some balances.
export const jagoMonthlyPages = [
  pageOf(
    [
      761,
      [
        [315, 'Laporan Keuangan Bulanan'],
        [415, 'September 2026'],
        [483, 'Halaman 1 dari 2'],
      ],
    ],
    [702, [[18, 'BUDI SANTOSO / 102000005678']]],
    [
      307,
      [
        [18, 'Nama Kantong'],
        [136, 'Mata Uang'],
        [205, 'Saldo Sebelumnya'],
        [506, 'Saldo Akhir'],
      ],
    ],
    [
      287,
      [
        [18, 'Kantong Utama'],
        [159, 'IDR'],
        [248, '1.000,76'],
        [528, '76.013,00'],
      ],
    ],
    [24, [[103, 'PT Bank Jago Tbk berizin dan diawasi oleh OJK']]],
  ),
  pageOf(
    [
      761,
      [
        [314, 'Laporan Keuangan Bulanan'],
        [415, 'September 2026'],
        [483, 'Halaman 2 dari 2'],
      ],
    ],
    [
      704,
      [
        [299, 'Saldo Sebelumnya'],
        [518, '1.000,76'],
      ],
    ],
    [702, [[19, 'Kantong Utama']]],
    [
      689,
      [
        [299, 'Total Pemasukan'],
        [487, '+500.015,34'],
      ],
    ],
    [687, [[19, 'ID Kantong 102000005678']]],
    [
      661,
      [
        [19, 'Akun Aktif, mulai'],
        [81, '04 May 2022'],
        [191, 'Mata Uang Dalam IDR'],
        [299, 'Saldo Akhir'],
        [521, '76.013,00'],
      ],
    ],
    [635, jagoHeader],
    [
      615,
      [
        [18, '02 Sep 2026'],
        [101, 'BUDI SANTOSO'],
        [191, 'Transfer Masuk'],
        [410, '+500.000'],
        [502, '501.000'],
      ],
    ],
    [
      606,
      [
        [18, '08.12'],
        [101, 'BCA 1234567890'],
        [191, 'ID# 260902-AAAA-000001'],
      ],
    ],
    [
      574,
      [
        [18, '02 Sep 2026'],
        [101, 'Dana Darurat'],
        [191, 'Tambah Uang Kantong'],
        [413, '-400.000'],
        [502, '101.000'],
      ],
    ],
    [
      565,
      [
        [18, '08.13'],
        [101, 'Pindah uang antar Kantong'],
        [191, 'ID# 260902-AAAA-000002'],
      ],
    ],
    [
      494,
      [
        [18, '05 Sep 2026'],
        [101, 'Toko Kopi Contoh'],
        [191, 'Pembayaran QRIS'],
        [281, 'Kopi susu'],
        [414, '-25.000'],
        [502, '76.000'],
      ],
    ],
    [
      485,
      [
        [18, '12.00'],
        [191, 'ID# 260905-AAAA-000004'],
      ],
    ],
    [
      454,
      [
        [18, '28 Sep 2026'],
        [101, 'Bunga'],
        [191, 'Bunga'],
        [441, '+15'],
        [502, '76.016'],
      ],
    ],
    [
      445,
      [
        [18, '04.59'],
        [101, 'Kantong Utama'],
      ],
    ],
    [
      414,
      [
        [18, '28 Sep 2026'],
        [101, 'Pajak Bunga'],
        [191, 'Pajak Bunga'],
        [442, '-3'],
        [502, '76.013'],
      ],
    ],
    [
      405,
      [
        [18, '04.59'],
        [101, 'Kantong Utama'],
      ],
    ],
    [
      362,
      [
        [299, 'Saldo Sebelumnya'],
        [518, '0,00'],
      ],
    ],
    [360, [[19, 'Dana Darurat']]],
    [345, [[19, 'ID Kantong 109000003928']]],
    [
      319,
      [
        [191, 'Mata Uang Dalam IDR'],
        [299, 'Saldo Akhir'],
        [521, '400.000,00'],
      ],
    ],
    [293, jagoHeader],
    [
      272,
      [
        [18, '02 Sep 2026'],
        [101, 'Kantong Utama'],
        [191, 'Pindah uang antar'],
        [412, '+400.000'],
        [499, '400.000'],
      ],
    ],
    [
      263,
      [
        [18, '08.13'],
        [191, 'Kantong'],
      ],
    ],
    [50, [[18, 'INFO PENTING']]],
    [24, [[103, 'PT Bank Jago Tbk berizin dan diawasi oleh OJK']]],
    [19, [[498, 'www.jago.com']]],
  ),
];

// The main Pocket's history, in English, with the sen in every balance.
export const jagoHistoryPages = [
  pageOf(
    [
      762,
      [
        [340, 'Pockets Transactions History'],
        [469, 'Page 1 of 2'],
      ],
    ],
    [720, [[18, 'BUDI SANTOSO']]],
    [
      708,
      [
        [18, 'Main Pocket 102000005678'],
        [400, 'Latest Balance per 05 Oct 2026'],
      ],
    ],
    [
      696,
      [
        [18, '01 Sep 2026 - 05 Oct 2026'],
        [400, 'IDR 51.013,00'],
      ],
    ],
    [
      660,
      [
        [18, 'Date & Time'],
        [101, 'Source/Destination'],
        [191, 'Transaction Details'],
        [281, 'Notes'],
        [435, 'Amount'],
        [525, 'Balance'],
      ],
    ],
    [645, [[18, 'September 2026']]],
    [
      615,
      [
        [18, '05 Sep 2026'],
        [101, 'Toko Kopi Contoh'],
        [191, 'QRIS Payment'],
        [281, 'Kopi susu'],
        [414, '-25.000'],
        [502, '76.000,76'],
      ],
    ],
    [
      606,
      [
        [18, '12:00'],
        [191, 'ID# 260905-AAAA-000004'],
      ],
    ],
    [24, [[103, 'PT Bank Jago Tbk is licensed and supervised by OJK']]],
  ),
  // This row starts above the page's repeated table header.
  pageOf(
    [
      762,
      [
        [340, 'Pockets Transactions History'],
        [469, 'Page 2 of 2'],
      ],
    ],
    [
      740,
      [
        [18, '01 Oct 2026'],
        [101, 'PLN'],
        [191, 'Bill Payment'],
        [281, 'Listrik -25.000'],
        [502, '51.000,76'],
      ],
    ],
    [731, [[18, '19:30']]],
    [
      700,
      [
        [18, 'Date & Time'],
        [101, 'Source/Destination'],
        [191, 'Transaction Details'],
        [281, 'Notes'],
        [435, 'Amount'],
        [525, 'Balance'],
      ],
    ],
  ),
];
