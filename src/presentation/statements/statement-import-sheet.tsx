import { Button } from '@ui-sdk/solid/button';
import { Checkbox, CheckboxIndicator } from '@ui-sdk/solid/checkbox';
import { Field, FieldLabel } from '@ui-sdk/solid/field';
import { FileInput, FileInputDropzone, FileInputTrigger } from '@ui-sdk/solid/file-input';
import { Input } from '@ui-sdk/solid/input';
import { Label } from '@ui-sdk/solid/label';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/solid/segmented-control';
import { Switch, SwitchThumb } from '@ui-sdk/solid/switch';
import { For, Show, createMemo } from 'solid-js';

import type { Category } from '../../domain/category/category';
import { categoryDisplayName, categoryMap } from '../../domain/category/category-tree';
import { formatMoney } from '../../domain/money/amounts';
import type { AccountView } from '../accounts/accounts.view-model';
import { AccountPicker } from '../components/account-picker';
import {
  ActionSheet,
  ActionSheetClose,
  ActionSheetDescription,
  ActionSheetTitle,
} from '../components/action-sheet';
import { CategorySelect } from '../components/category-select';
import { FormMessage } from '../components/form-message';
import { CheckIcon, ChevronDownIcon, UploadIcon } from '../components/icons';
import { usePrivacy } from '../components/privacy-context';
import type { ImportRow, StatementImportViewModel } from './statement-import.view-model';

const MAX_FILE_BYTES = 10_000_000;

const shortDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

const countOf = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

function ChooseFile(props: { vm: StatementImportViewModel }) {
  const vm = () => props.vm;
  const formats = () => vm().importer()?.formats ?? [];
  const formatNames = () =>
    formats()
      .map((format) => format.toUpperCase())
      .join(' or ');
  return (
    <form
      class="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void vm().openFile(vm().file(), vm().password());
      }}
    >
      <div class="flex flex-col gap-2 rounded-xl bg-(--ui-background) px-3.5 py-3 text-sm">
        <span class="font-medium">Where to get the file</span>
        <ul class="flex list-disc flex-col gap-1 ps-4 text-(--ui-muted-foreground)">
          <For each={vm().importer()?.sources ?? []}>{(source) => <li>{source}</li>}</For>
        </ul>
      </div>

      <FileInput
        accept={formats().map((format) => `.${format}`)}
        maxSize={MAX_FILE_BYTES}
        disabled={vm().pending()}
        onValueChange={([file]) => void vm().openFile(file ?? null)}
      >
        <FileInputDropzone>
          <UploadIcon class="size-6" />
          <p>{vm().file()?.name ?? `Drop the ${formatNames()} file here`}</p>
          <p data-slot="hint">
            Your browser reads the file. Finn receives its transactions, not the file.
          </p>
          <FileInputTrigger>{vm().pending() ? 'Reading...' : 'Choose file'}</FileInputTrigger>
        </FileInputDropzone>
      </FileInput>

      <Show when={vm().needsPassword()}>
        <Field name="password">
          <FieldLabel>File password</FieldLabel>
          <Input
            type="password"
            autocomplete="off"
            required
            value={vm().password()}
            onValueChange={(next) => vm().setPassword(next)}
          />
        </Field>
      </Show>

      <FormMessage error={vm().error()} />
      <div class="flex justify-end gap-2 pt-1">
        <ActionSheetClose class="h-9 rounded-full px-4">Cancel</ActionSheetClose>
        <Show when={vm().needsPassword()}>
          <Button
            type="submit"
            data-variant="solid"
            class="h-9 rounded-full px-4"
            disabled={vm().pending()}
          >
            {vm().pending() ? 'Opening...' : 'Open file'}
          </Button>
        </Show>
      </div>
    </form>
  );
}

function StatementRowItem(props: {
  vm: StatementImportViewModel;
  row: ImportRow;
  targetLabel: string;
  accounts: ReadonlyArray<AccountView>;
  categories: ReadonlyArray<Category>;
}) {
  const privacy = usePrivacy();
  const row = () => props.row;
  const kind = () => (row().amount < 0 ? 'expense' : 'income');
  const editing = () => props.vm.editedKey() === row().key;
  const categoryId = () => {
    const { target } = row();
    return target.kind === 'category' ? target.categoryId : null;
  };
  const otherAccountId = () => {
    const { target } = row();
    return target.kind === 'transfer' ? target.accountId : null;
  };
  const defaultCategoryId = () =>
    props.categories.find(
      (c) => c.system && c.kind === kind() && ['Uncategorized', 'Other'].includes(c.name),
    )?.id;

  const setTargetKind = (next: string | null) => {
    const [firstAccount] = props.accounts;
    const fallback = defaultCategoryId();
    if (next === 'transfer' && firstAccount) {
      props.vm.updateRow(row().key, { target: { kind: 'transfer', accountId: firstAccount.id } });
    } else if (next === 'category' && fallback) {
      props.vm.updateRow(row().key, { target: { kind: 'category', categoryId: fallback } });
    }
  };

  return (
    <li class="flex flex-col gap-2 py-3">
      <div class="flex items-start gap-3">
        <Checkbox
          class="mt-0.5"
          aria-label={`Import ${row().description}, ${shortDate(row().date)}`}
          checked={row().selected}
          onCheckedChange={(checked) =>
            props.vm.updateRow(row().key, { selected: checked === true })
          }
        >
          <CheckboxIndicator>
            <CheckIcon />
          </CheckboxIndicator>
        </Checkbox>
        <div class={`flex min-w-0 flex-1 flex-col gap-1 ${row().selected ? '' : 'opacity-60'}`}>
          <span class="line-clamp-2 text-sm font-medium wrap-anywhere">{row().description}</span>
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-(--ui-muted-foreground)">
            <span>{shortDate(row().date)}</span>
            <Show
              when={row().selected}
              fallback={<span>{row().recordedAs ? 'Already in Finn' : 'Skipped'}</span>}
            >
              <button
                type="button"
                aria-expanded={editing() ? 'true' : 'false'}
                aria-label={`Change ${props.targetLabel} for ${row().description}`}
                onClick={() => props.vm.setEditedKey(editing() ? null : row().key)}
                class="inline-flex items-center gap-1 rounded-full bg-(--ui-muted) px-2.5 py-1 font-medium text-(--ui-foreground) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border)"
              >
                {props.targetLabel}
                <ChevronDownIcon class="size-3" />
              </button>
            </Show>
          </div>
        </div>
        <span
          class={`money shrink-0 text-sm ${row().amount > 0 ? 'text-(--finn-positive)' : ''} ${
            row().selected ? '' : 'opacity-60'
          }`}
        >
          {privacy.mask(`${row().amount > 0 ? '+' : ''}${formatMoney(row().amount, 'IDR')}`)}
        </span>
      </div>

      <Show when={editing() && row().selected}>
        <div class="flex flex-col gap-3 rounded-xl bg-(--ui-background) p-3">
          <Show when={props.accounts.length > 0}>
            <SegmentedControl
              aria-label="Record as"
              value={row().target.kind}
              onValueChange={setTargetKind}
            >
              <SegmentedControlIndicator />
              <SegmentedControlItem value="category">
                {kind() === 'expense' ? 'Expense' : 'Income'}
              </SegmentedControlItem>
              <SegmentedControlItem value="transfer">Transfer</SegmentedControlItem>
            </SegmentedControl>
          </Show>
          <Show
            when={row().target.kind === 'category'}
            fallback={
              <AccountPicker
                ariaLabel={kind() === 'expense' ? 'Transfer to' : 'Transfer from'}
                accounts={props.accounts}
                value={otherAccountId()}
                onValueChange={(accountId) =>
                  accountId &&
                  props.vm.updateRow(row().key, { target: { kind: 'transfer', accountId } })
                }
              />
            }
          >
            <CategorySelect
              ariaLabel="Category"
              categories={props.categories}
              kind={kind()}
              value={categoryId()}
              onValueChange={(next) =>
                next &&
                props.vm.updateRow(row().key, { target: { kind: 'category', categoryId: next } })
              }
            />
          </Show>
        </div>
      </Show>
    </li>
  );
}

function ReviewRows(props: {
  vm: StatementImportViewModel;
  accounts: ReadonlyArray<AccountView>;
  categories: ReadonlyArray<Category>;
}) {
  const vm = () => props.vm;
  const privacy = usePrivacy();
  const otherAccounts = createMemo(() =>
    props.accounts.filter(
      (a) => a.id !== vm().account()?.id && !a.archived && a.currency === 'IDR',
    ),
  );
  const categoriesById = createMemo(() => categoryMap(props.categories));
  const accountsById = createMemo(
    () => new Map<string, AccountView>(props.accounts.map((a) => [a.id, a])),
  );
  const targetLabel = ({ target, amount }: ImportRow) => {
    if (target.kind === 'transfer') {
      const name = accountsById().get(target.accountId)?.name ?? 'another account';
      return amount < 0 ? `Transfer to ${name}` : `Transfer from ${name}`;
    }
    const category = categoriesById().get(target.categoryId);
    return category ? categoryDisplayName(category, categoriesById()) : 'Choose a category';
  };
  const summary = () => {
    const recorded = vm()
      .rows()
      .filter((row) => row.recordedAs !== null).length;
    const pendingCount = vm().statement()?.pendingCount ?? 0;
    return [
      vm().importedCount() > 0 && `${countOf(vm().importedCount(), 'transaction')} imported before`,
      recorded > 0 && `${countOf(recorded, 'transaction')} already recorded in Finn`,
      pendingCount > 0 && `${countOf(pendingCount, 'pending transaction')} left out`,
    ].filter((part) => part !== false);
  };
  const closingBalance = () => vm().section()?.closingBalance ?? 0;
  const allSelected = () => vm().selectedRows().length === vm().rows().length;

  return (
    <div class="flex flex-col gap-4">
      <Show when={(vm().statement()?.sections.length ?? 0) > 1}>
        <div class="flex flex-col gap-2">
          <span class="text-sm font-medium">Pocket</span>
          <div role="group" aria-label="Pocket" class="flex flex-wrap gap-2">
            <For each={vm().statement()?.sections ?? []}>
              {(section, index) => (
                <Button
                  data-variant={index() === vm().sectionIndex() ? 'solid' : undefined}
                  aria-pressed={index() === vm().sectionIndex() ? 'true' : 'false'}
                  class="h-8 rounded-full px-3 text-xs"
                  disabled={vm().pending()}
                  onClick={() => void vm().chooseSection(index())}
                >
                  {section.name ?? section.accountNumber ?? `Pocket ${index() + 1}`}
                </Button>
              )}
            </For>
          </div>
        </div>
      </Show>

      <Show when={vm().otherNumber()}>
        {(number) => (
          <FormMessage
            error={`This file is for account ${privacy.accountNumber(number())}, not the number saved on ${vm().account()?.name}.`}
          />
        )}
      </Show>
      <Show when={summary().length > 0}>
        <p class="text-sm text-(--ui-muted-foreground)">{summary().join(', ')}.</p>
      </Show>

      <Show
        when={vm().rows().length > 0}
        fallback={
          <p class="rounded-xl bg-(--ui-background) px-4 py-6 text-center text-sm text-(--ui-muted-foreground)">
            Every transaction in this file is already in Finn.
          </p>
        }
      >
        <div class="flex items-center justify-between gap-2 text-sm">
          <span class="font-medium">
            {vm().selectedRows().length} of {vm().rows().length} selected
          </span>
          <Button
            data-variant="ghost"
            class="h-8 rounded-full px-3 text-xs"
            onClick={() => vm().selectAll(!allSelected())}
          >
            {allSelected() ? 'Clear all' : 'Select all'}
          </Button>
        </div>
        <ul class="-mt-2 flex flex-col divide-y divide-(--ui-border)">
          <For each={vm().rows()} keyed={(row) => row.key}>
            {(row) => (
              <StatementRowItem
                vm={vm()}
                row={row()}
                targetLabel={targetLabel(row())}
                accounts={otherAccounts()}
                categories={props.categories}
              />
            )}
          </For>
        </ul>
      </Show>

      <div class="flex flex-col gap-2 rounded-xl bg-(--ui-background) px-3.5 py-3 text-sm">
        <div class="flex justify-between gap-3">
          <span class="text-(--ui-muted-foreground)">Balance in the file</span>
          <span class="money">{privacy.money(closingBalance(), 'IDR')}</span>
        </div>
        <div class="flex justify-between gap-3">
          <span class="text-(--ui-muted-foreground)">Balance in Finn after importing</span>
          <span class="money">
            {privacy.money(vm().matchBalance() ? closingBalance() : vm().balanceAfter(), 'IDR')}
          </span>
        </div>
        <Label class="flex items-center justify-between gap-3 border-t border-(--ui-border) pt-2">
          <span class="flex flex-col">
            <span class="font-medium">Match the balance in the file</span>
            <span class="text-xs text-(--ui-muted-foreground)">
              Changes the starting balance to make up any difference.
            </span>
          </span>
          <Switch checked={vm().matchBalance()} onCheckedChange={vm().setMatchBalance}>
            <SwitchThumb />
          </Switch>
        </Label>
      </div>

      <FormMessage error={vm().error()} />
      <div class="flex justify-end gap-2 pt-1">
        <Button
          class="h-9 rounded-full px-4"
          disabled={vm().pending()}
          onClick={() => vm().forgetFile()}
        >
          Choose another file
        </Button>
        <Button
          data-variant="solid"
          class="h-9 rounded-full px-4"
          disabled={vm().pending() || (vm().selectedRows().length === 0 && !vm().matchBalance())}
          onClick={() => void vm().save()}
        >
          {vm().pending()
            ? 'Importing...'
            : vm().selectedRows().length === 0
              ? 'Update balance'
              : `Import ${countOf(vm().selectedRows().length, 'transaction')}`}
        </Button>
      </div>
    </div>
  );
}

export function StatementImportSheet(props: {
  vm: StatementImportViewModel;
  accounts: ReadonlyArray<AccountView>;
  categories: ReadonlyArray<Category>;
}) {
  return (
    <ActionSheet
      open={props.vm.account() !== null}
      onOpenChange={(open) => {
        if (!open) {
          props.vm.close();
        }
      }}
    >
      <Show when={props.vm.account()}>
        {(account) => (
          <div class="flex flex-col gap-4 pb-2">
            <div class="flex flex-col gap-2">
              <ActionSheetTitle>Import history</ActionSheetTitle>
              <ActionSheetDescription class="text-xs text-(--ui-muted-foreground)">
                Add transactions to {account().name} from a file you downloaded.
              </ActionSheetDescription>
            </div>
            <Show when={props.vm.section()} fallback={<ChooseFile vm={props.vm} />}>
              <ReviewRows vm={props.vm} accounts={props.accounts} categories={props.categories} />
            </Show>
          </div>
        )}
      </Show>
    </ActionSheet>
  );
}
