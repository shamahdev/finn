import type { AccountPresetId } from '../account/account-presets';
import { parseBcaStatement } from './bca-statement';
import { parseJagoStatement } from './jago-statement';
import type { ParsedStatement, StatementFile } from './statement';

export type StatementImporter = {
  readonly formats: ReadonlyArray<StatementFile['kind']>;
  // Where the User finds the file, one line for each place that offers it.
  readonly sources: ReadonlyArray<string>;
  readonly parse: (file: StatementFile) => ParsedStatement;
};

// Every bank and e-wallet writes its own file, so each Account preset has its
// own importer. To support another one, write its parser and list it here.
const importers: Partial<Record<AccountPresetId, StatementImporter>> = {
  bca: {
    formats: ['csv', 'pdf'],
    sources: [
      'myBCA: open e-Statement, choose Tabungan & Giro and a month, then download the PDF.',
      'KlikBCA: open Mutasi Rekening, choose the dates, then download the CSV.',
    ],
    parse: parseBcaStatement,
  },
  jago: {
    formats: ['pdf'],
    sources: [
      'One Pocket: open the Pocket in the Jago app and download its transaction history.',
      'Every Pocket: open Pockets, tap the menu, then choose e-Statements and a month.',
    ],
    parse: parseJagoStatement,
  },
};

// Statements are in rupiah, so an Account in another currency has no importer.
export const statementImporterFor = (account: {
  readonly preset: AccountPresetId | null;
  readonly currency: string;
}): StatementImporter | null =>
  account.preset !== null && account.currency === 'IDR'
    ? (importers[account.preset] ?? null)
    : null;
