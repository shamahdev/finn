import { useRouter } from '@tanstack/solid-router';
import { toast } from '@ui-sdk/solid/toast';
import { createMemo, createSignal } from 'solid-js';

import type { AccountPresetId } from '../../domain/account/account-presets';
import type { Currency } from '../../domain/money/amounts';
import { MAX_STATEMENT_ROWS } from '../../domain/statement/statement';
import type { ParsedStatement, StatementRow } from '../../domain/statement/statement';
import { statementImporterFor } from '../../domain/statement/statement-importers';
import { createFormAction } from '../components/create-form-action';
import { invalidateAppData } from '../components/invalidate-data';
import { hasName } from './read-pdf';
import { readStatementFile } from './read-statement-file';
import { importStatementRows, reviewStatementRows } from './statements.functions';

type ImportAccount = {
  readonly id: string;
  readonly name: string;
  readonly preset: AccountPresetId | null;
  readonly currency: Currency;
  readonly accountNumber: string | null;
};

type Reviewed = Extract<Awaited<ReturnType<typeof reviewStatementRows>>, { ok: true }>['value'];
export type RowTarget =
  | { readonly kind: 'category'; readonly categoryId: string }
  | { readonly kind: 'transfer'; readonly accountId: string };
export type ImportRow = StatementRow & {
  readonly recordedAs: string | null;
  readonly selected: boolean;
  readonly target: RowTarget;
};

const digitsOf = (text: string | null) => (text ?? '').replaceAll(/\D/g, '');
const failed = (message: string) => ({ ok: false as const, message });

export function createStatementImportViewModel() {
  const router = useRouter();
  const action = createFormAction();
  const [account, setAccount] = createSignal<ImportAccount | null>(null);
  const [file, setFile] = createSignal<File | null>(null);
  const [password, setPassword] = createSignal('');
  const [needsPassword, setNeedsPassword] = createSignal(false);
  const [statement, setStatement] = createSignal<ParsedStatement | null>(null);
  const [sectionIndex, setSectionIndex] = createSignal(0);
  const [review, setReview] = createSignal<Reviewed | null>(null);
  const [rows, setRows] = createSignal<ReadonlyArray<ImportRow>>([]);
  const [matchBalance, setMatchBalance] = createSignal(false);
  const [editedKey, setEditedKey] = createSignal<string | null>(null);

  const importer = () => {
    const target = account();
    return target ? statementImporterFor(target) : null;
  };
  const section = () => statement()?.sections[sectionIndex()] ?? null;

  const forgetFile = () => {
    action.clear();
    setFile(null);
    setPassword('');
    setNeedsPassword(false);
    setStatement(null);
    setReview(null);
    setRows([]);
    setEditedKey(null);
  };
  const open = (target: ImportAccount) => {
    forgetFile();
    setAccount(target);
  };
  const close = () => {
    forgetFile();
    setAccount(null);
  };

  const showReview = (parsed: ParsedStatement, index: number, reviewed: Reviewed) => {
    const byKey = new Map(reviewed.rows.map((row) => [row.key, row]));
    setStatement(parsed);
    setSectionIndex(index);
    setReview(reviewed);
    setMatchBalance(reviewed.isEmpty);
    setEditedKey(null);
    setRows(
      parsed.sections[index].rows.flatMap((row) => {
        const found = byKey.get(row.key);
        return found && !found.imported
          ? [
              {
                ...row,
                recordedAs: found.recordedAs,
                selected: found.recordedAs === null,
                target: found.target,
              },
            ]
          : [];
      }),
    );
  };

  const reviewSection = async (target: ImportAccount, parsed: ParsedStatement, index: number) => {
    const { rows: found } = parsed.sections[index];
    if (found.length > MAX_STATEMENT_ROWS) {
      return failed(
        `This file has ${found.length} rows, and Finn imports up to ${MAX_STATEMENT_ROWS} at a time. Download a shorter period.`,
      );
    }
    const result = await reviewStatementRows({
      data: { accountId: target.id, rows: [...found] },
    });
    return result.ok ? { ok: true as const, parsed, index, reviewed: result.value } : result;
  };

  // Pockets keep their own numbers, so the Account's number finds its section.
  const sectionFor = (target: ImportAccount, parsed: ParsedStatement) => {
    const number = digitsOf(target.accountNumber);
    const found = parsed.sections.findIndex((s) => number !== '' && s.accountNumber === number);
    return Math.max(found, 0);
  };

  const readFile = async (target: ImportAccount, chosen: File, secret: string) => {
    const reader = statementImporterFor(target);
    if (!reader) {
      return failed(`Finn cannot import files from ${target.name} yet.`);
    }
    try {
      const parsed = reader.parse(await readStatementFile(chosen, secret));
      if (parsed.sections.every((s) => s.rows.length === 0)) {
        return failed('This file has no booked transactions.');
      }
      return await reviewSection(target, parsed, sectionFor(target, parsed));
    } catch (error) {
      if (hasName(error, 'PdfPasswordNeeded')) {
        setNeedsPassword(true);
        return failed(error.message);
      }
      if (hasName(error, 'StatementUnreadable')) {
        return failed(error.message);
      }
      return failed('Finn could not open this file. Download it again and retry.');
    }
  };

  const openFile = (chosen: File | null, secret = '') => {
    const target = account();
    setFile(chosen);
    action.clear();
    if (!target || !chosen) {
      return;
    }
    return action.run(
      () => readFile(target, chosen, secret),
      (result) => {
        if (result.ok) {
          showReview(result.parsed, result.index, result.reviewed);
        }
      },
    );
  };

  const chooseSection = (index: number) => {
    const target = account();
    const parsed = statement();
    if (!target || !parsed || index === sectionIndex()) {
      return;
    }
    return action.run(
      () => reviewSection(target, parsed, index),
      (result) => {
        if (result.ok) {
          showReview(result.parsed, result.index, result.reviewed);
        }
      },
    );
  };

  const selectedRows = createMemo(() => rows().filter((row) => row.selected));
  const updateRow = (key: string, change: Partial<Pick<ImportRow, 'selected' | 'target'>>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)));
  const selectAll = (selected: boolean) =>
    setRows((current) => current.map((row) => ({ ...row, selected })));

  // The Balance at the end of the statement if the selected rows are imported.
  const balanceAfter = () =>
    (review()?.balance ?? 0) + selectedRows().reduce((sum, row) => sum + row.amount, 0);

  const save = () => {
    const target = account();
    const from = section();
    if (!target || !from) {
      return;
    }
    const chosen = selectedRows();
    const lastDate = from.rows.reduce((last, row) => (row.date > last ? row.date : last), '');
    return action.run(
      () =>
        importStatementRows({
          data: {
            accountId: target.id,
            rows: chosen.map(({ key, date, amount, description, target: into }) => ({
              key,
              date,
              amount,
              description,
              target: into,
            })),
            linked: rows().flatMap(({ key, recordedAs, selected }) =>
              recordedAs !== null && !selected ? [{ key, transactionId: recordedAs }] : [],
            ),
            matchBalance: matchBalance() ? { date: lastDate, balance: from.closingBalance } : null,
          },
        }),
      (result) => {
        if (result.ok) {
          const { recorded } = result.value;
          toast.success(
            `Imported ${recorded} ${recorded === 1 ? 'transaction' : 'transactions'} to ${target.name}`,
          );
          close();
          void invalidateAppData(router);
        }
      },
    );
  };

  return {
    account,
    importer,
    open,
    close,
    pending: action.pending,
    error: action.error,
    file,
    openFile,
    forgetFile,
    password,
    setPassword,
    needsPassword,
    statement,
    section,
    sectionIndex,
    chooseSection,
    // The file names an account other than the one it is being imported to.
    otherNumber: () => {
      const found = section()?.accountNumber ?? '';
      const expected = digitsOf(account()?.accountNumber ?? null);
      return found !== '' && expected !== '' && found !== expected ? found : null;
    },
    importedCount: () => (section()?.rows.length ?? 0) - rows().length,
    rows,
    selectedRows,
    updateRow,
    selectAll,
    editedKey,
    setEditedKey,
    matchBalance,
    setMatchBalance,
    balanceAfter,
    save,
  };
}

export type StatementImportViewModel = ReturnType<typeof createStatementImportViewModel>;
