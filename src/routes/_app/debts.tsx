import { createFileRoute } from '@tanstack/solid-router';
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@ui-sdk/solid/alert-dialog';
import { Button } from '@ui-sdk/solid/button';
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@ui-sdk/solid/collapsible';
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/solid/dialog';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import { Menu, MenuContent, MenuItem, MenuItemIcon, MenuTrigger } from '@ui-sdk/solid/menu';
import { NumberInput, NumberInputControl, NumberInputGroup } from '@ui-sdk/solid/number-input';
import { Progress, ProgressIndicator, ProgressLabel, ProgressTrack } from '@ui-sdk/solid/progress';
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from '@ui-sdk/solid/segmented-control';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectItemIcon,
  SelectTrigger,
  SelectValue,
  SelectValueIcon,
} from '@ui-sdk/solid/select';
import { For, Show, createEffect, createMemo } from 'solid-js';

import {
  accountColorNames,
  accountColors,
  accountIconLabels,
  accountIcons,
} from '../../domain/account/account-presets';
import { lenderPresets } from '../../domain/debt/debt-terms';
import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import {
  AccountBadge,
  AccountIconGlyph,
  LenderBadge,
} from '../../presentation/components/account-badge';
import { DateField } from '../../presentation/components/date-field';
import { FormMessage } from '../../presentation/components/form-message';
import { FieldLabelWithHelp, HelpTooltip } from '../../presentation/components/help-tooltip';
import {
  ChevronDownIcon,
  HandCoinsIcon,
  MoreHorizontalIcon,
  PlusIcon,
  ReceiptTextIcon,
  SlidersHorizontalIcon,
  TrashIcon,
} from '../../presentation/components/icons';
import { CurrencyMoneyInput, MoneyInput } from '../../presentation/components/money-input';
import { EmptyState, PageHeader, StatusPill } from '../../presentation/components/ui-primitives';
import { getDebtsPage } from '../../presentation/debts/debts.functions';
import { createDebtsViewModel } from '../../presentation/debts/debts.view-model';

const formatGroupTotal = (items: ReadonlyArray<{ amount: number; currency: Currency }>) => {
  const totals = new Map<Currency, number>();
  for (const item of items) {
    totals.set(item.currency, (totals.get(item.currency) ?? 0) + item.amount);
  }
  if (totals.size === 0) {
    return formatMoney(0, 'IDR');
  }
  return [...totals.entries()]
    .map(([currency, amount]) => formatMoney(amount, currency))
    .join(' + ');
};

type QuickCreateSearch = {
  new?: '1';
};

export const Route = createFileRoute('/_app/debts')({
  validateSearch: (search: { new?: unknown }): QuickCreateSearch =>
    search.new === '1' || search.new === true ? { new: '1' } : {},
  head: () => ({ meta: [{ title: 'Debts · Finn' }] }),
  loader: () => getDebtsPage(),
  component: Debts,
});

const shortDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

const lenderGroups = [
  { label: 'Banks', items: lenderPresets.filter((p) => p.kind === 'bank') },
  { label: 'Paylater', items: lenderPresets.filter((p) => p.kind === 'paylater') },
  { label: 'People', items: lenderPresets.filter((p) => p.kind === 'person') },
];

function PercentInput(props: {
  name: string;
  defaultValue: number;
  ariaLabel?: string;
  onChange?: (value: number | null) => void;
}) {
  return (
    <NumberInput
      name={props.name}
      min={0}
      max={100}
      step={0.01}
      locale="id-ID"
      format={{ style: 'unit', unit: 'percent', maximumFractionDigits: 2 }}
      defaultValue={props.defaultValue}
      onValueChange={(value) => props.onChange?.(value)}
    >
      <NumberInputGroup class="w-full">
        <NumberInputControl aria-label={props.ariaLabel} class="w-full" />
      </NumberInputGroup>
    </NumberInput>
  );
}

function Debts() {
  const page = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const vm = createDebtsViewModel(page);

  createEffect(
    () => search().new,
    (requested) => {
      if (requested === '1') {
        vm.openAdd();
        void navigate({ search: {}, replace: true });
      }
    },
  );

  const summary = createMemo(() => {
    const remainingByCurrency = new Map<Currency, number>();
    let overdueTotal = 0;
    for (const debt of page().view.debts) {
      if (debt.remaining > 0) {
        remainingByCurrency.set(
          debt.currency,
          (remainingByCurrency.get(debt.currency) ?? 0) + debt.remaining,
        );
      }
      overdueTotal += debt.overdue;
    }
    const remainingText =
      remainingByCurrency.size === 0
        ? formatMoney(0, 'IDR')
        : [...remainingByCurrency.entries()]
            .map(([currency, amount]) => formatMoney(amount, currency))
            .join(' + ');
    return {
      remainingText,
      overdueTotal,
      activeCount: page().view.debts.filter((d) => d.remaining > 0).length,
    };
  });

  return (
    <div class="flex flex-col gap-6">
      <PageHeader
        title="Debts"
        subtitle="Track installments, paylater plans, and how each payday covers them."
        actions={
          <Button
            data-variant="accent"
            onClick={() => vm.openAdd()}
            class="h-10 w-full rounded-full px-4 sm:w-auto"
          >
            <PlusIcon class="size-4" />
            Add debt
          </Button>
        }
      />

      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs">
          <span class="text-xs font-medium text-(--ui-muted-foreground)">Remaining debt</span>
          <span class="truncate font-display text-xl font-bold tabular-nums">
            {summary().remainingText}
          </span>
        </div>
        <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs">
          <div class="flex items-center gap-1">
            <span class="text-xs font-medium text-(--ui-muted-foreground)">Net worth</span>
            <HelpTooltip label="About net worth">
              Account Balances minus Remaining debt, with USD converted at the latest Exchange rate.
            </HelpTooltip>
          </div>
          <span class="truncate font-display text-xl font-bold tabular-nums">
            {page().view.netWorth === null
              ? 'Unavailable'
              : formatMoney(page().view.netWorth ?? 0, 'IDR')}
          </span>
        </div>
        <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs">
          <span class="text-xs font-medium text-(--ui-muted-foreground)">Active debts</span>
          <span class="font-display text-xl font-bold tabular-nums">{summary().activeCount}</span>
        </div>
        <div class="flex flex-col gap-0.5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs">
          <span class="text-xs font-medium text-(--ui-muted-foreground)">Overdue installments</span>
          <span
            class={`font-display text-xl font-bold tabular-nums ${
              summary().overdueTotal > 0 ? 'text-(--finn-danger)' : ''
            }`}
          >
            {summary().overdueTotal}
          </span>
        </div>
      </div>

      <FormMessage error={vm.adding() || vm.paying() || vm.deleting() ? '' : vm.error()} />

      <Show when={page().view.groups.length > 0}>
        <section
          class="flex flex-col gap-3 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-5 shadow-2xs"
          aria-labelledby="upcoming-heading"
        >
          <h2 id="upcoming-heading" class="text-base font-semibold">
            {page().view.groupedBy === 'payday'
              ? 'Installments by Payday'
              : 'Installments by Period'}
          </h2>
          <div class="grid gap-4 md:grid-cols-2">
            <For each={page().view.groups}>
              {(group) => (
                <div class="flex flex-col gap-2 rounded-2xl bg-(--ui-background) p-4">
                  <div class="flex items-baseline justify-between gap-2">
                    <h3 class="text-sm font-semibold">{group.label}</h3>
                    <span class="text-xs font-semibold text-(--finn-forest) tabular-nums">
                      {formatGroupTotal(group.items)}
                    </span>
                  </div>
                  <ul class="flex flex-col gap-1.5 text-sm">
                    <For each={group.items}>
                      {(item) => (
                        <li class="flex items-center justify-between gap-3">
                          <span class="min-w-0 truncate">
                            <span class="font-medium">{item.debtName}</span>
                            <span class="text-xs text-(--ui-muted-foreground)">
                              {' '}
                              · {shortDate(item.dueDate)}
                            </span>
                            <Show when={item.overdue}>
                              <StatusPill tone="danger" class="ms-2">
                                Overdue
                              </StatusPill>
                            </Show>
                          </span>
                          <span class="shrink-0 font-semibold tabular-nums">
                            {formatMoney(item.amount, item.currency)}
                          </span>
                        </li>
                      )}
                    </For>
                  </ul>
                </div>
              )}
            </For>
          </div>
        </section>
      </Show>

      <section class="flex flex-col gap-4" aria-labelledby="debts-heading">
        <h2 id="debts-heading" class="text-base font-semibold">
          All debts
        </h2>
        <Show
          when={page().view.debts.length > 0}
          fallback={
            <EmptyState
              icon={<ReceiptTextIcon class="size-5" />}
              title="No Debts recorded"
              description="Add paylater plans, bank loans, or money owed to track installments and repayment progress."
              action={
                <Button data-variant="accent" class="rounded-full" onClick={() => vm.openAdd()}>
                  <PlusIcon class="size-4" />
                  Add debt
                </Button>
              }
            />
          }
        >
          <For each={page().view.debts}>
            {(debt) => {
              const paidInstallments = () =>
                debt.installments.filter((installment) => installment.paidBy !== null).length;
              return (
                <article class="flex flex-col gap-4 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-5 shadow-2xs">
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <div class="flex min-w-0 flex-1 items-center gap-3">
                      <LenderBadge lender={debt.lender} />
                      <div class="flex min-w-0 flex-col gap-0.5">
                        <div class="flex flex-wrap items-center gap-2">
                          <h3 class="truncate text-base font-semibold">{debt.name}</h3>
                          <Show when={debt.overdue > 0}>
                            <StatusPill tone="danger">{debt.overdue} overdue</StatusPill>
                          </Show>
                          <Show when={debt.remaining === 0}>
                            <StatusPill tone="positive">Paid off</StatusPill>
                          </Show>
                        </div>
                        <span class="text-xs text-(--ui-muted-foreground) tabular-nums">
                          {formatMoney(debt.remaining, debt.currency)} left of{' '}
                          {formatMoney(debt.total, debt.currency)}
                        </span>
                      </div>
                    </div>

                    <Menu>
                      <MenuTrigger
                        aria-label={`Actions for ${debt.name}`}
                        disabled={vm.pending()}
                        class="flex size-8 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
                      >
                        <MoreHorizontalIcon class="size-4" />
                      </MenuTrigger>
                      <MenuContent align="end">
                        <MenuItem class="text-(--finn-danger)" onSelect={() => vm.openDelete(debt)}>
                          <MenuItemIcon>
                            <TrashIcon />
                          </MenuItemIcon>
                          Delete debt
                        </MenuItem>
                      </MenuContent>
                    </Menu>
                  </div>

                  <Progress
                    value={Math.max(0, debt.total - debt.remaining)}
                    min={0}
                    max={debt.total || 1}
                  >
                    <ProgressLabel class="sr-only">Repayment progress</ProgressLabel>
                    <ProgressTrack>
                      <ProgressIndicator />
                    </ProgressTrack>
                  </Progress>

                  <Collapsible defaultOpen={debt.installments.length <= 6}>
                    <CollapsibleTrigger class="group flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-sm font-semibold text-(--ui-muted-foreground) hover:bg-(--ui-muted)/60 hover:text-(--ui-foreground)">
                      <span>
                        Installments ({paidInstallments()}/{debt.installments.length} paid)
                      </span>
                      <ChevronDownIcon class="size-4 shrink-0 transition-transform group-data-open:rotate-180" />
                    </CollapsibleTrigger>
                    <CollapsiblePanel>
                      <ul class="mt-1 flex flex-col divide-y divide-(--ui-border) text-sm">
                        <For each={debt.installments}>
                          {(installment) => (
                            <li class="flex items-center gap-3 px-2 py-2.5">
                              <span class="w-8 shrink-0 text-xs font-medium text-(--ui-muted-foreground)">
                                #{installment.number}
                              </span>
                              <span class="min-w-0 flex-1 font-medium">
                                {shortDate(installment.dueDate)}
                              </span>
                              <span class="shrink-0 font-semibold tabular-nums">
                                {formatMoney(installment.amount, debt.currency)}
                              </span>
                              <Show
                                when={installment.paidBy === null}
                                fallback={
                                  <StatusPill tone="positive" class="w-20 justify-center">
                                    Paid
                                  </StatusPill>
                                }
                              >
                                <Button
                                  data-variant="accent"
                                  class="h-8 w-20 shrink-0 rounded-full text-xs"
                                  disabled={vm.pending()}
                                  onClick={() => vm.openPay(debt, installment)}
                                >
                                  <HandCoinsIcon class="size-3.5" />
                                  Pay
                                </Button>
                              </Show>
                            </li>
                          )}
                        </For>
                      </ul>
                    </CollapsiblePanel>
                  </Collapsible>
                </article>
              );
            }}
          </For>
        </Show>
      </section>

      <Dialog
        open={vm.adding()}
        onOpenChange={(open) => {
          if (!open) {
            vm.closeAdd();
          }
        }}
      >
        <DialogBackdrop />
        <DialogContent class="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <form
            class="flex flex-col gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              void vm.save(event.currentTarget);
            }}
          >
            <DialogTitle>Add debt</DialogTitle>

            <div class="flex flex-col gap-3 rounded-2xl bg-(--ui-background) p-4">
              <span class="text-xs font-semibold tracking-wider text-(--ui-muted-foreground) uppercase">
                1. Lender
              </span>
              <Field>
                <FieldLabelWithHelp
                  label="Lender"
                  help="A Debt is not an Account, and taking one on is not a Transaction. Preset terms are starting values; check them against your contract."
                />
                <Select
                  value={vm.lenderId()}
                  onValueChange={(next) => next && vm.chooseLender(next)}
                >
                  <SelectTrigger class="w-full bg-(--ui-surface)">
                    <SelectValueIcon />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <For each={lenderGroups}>
                      {(group) => (
                        <SelectGroup>
                          <SelectGroupLabel>{group.label}</SelectGroupLabel>
                          <For each={group.items}>
                            {(preset) => (
                              <SelectItem value={preset.id}>
                                <SelectItemIcon>
                                  <LenderBadge size="sm" lender={{ preset: preset.id }} />
                                </SelectItemIcon>
                                {preset.name}
                              </SelectItem>
                            )}
                          </For>
                        </SelectGroup>
                      )}
                    </For>
                    <SelectItem value="custom">
                      <SelectItemIcon>
                        <SlidersHorizontalIcon class="size-4" />
                      </SelectItemIcon>
                      Custom lender
                    </SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Show when={vm.lenderId() === 'custom'}>
                <Field name="lenderName">
                  <FieldLabel>Lender name</FieldLabel>
                  <Input required maxlength={80} class="bg-(--ui-surface)" />
                  <FieldError match="valueMissing">Enter the Lender name.</FieldError>
                </Field>
                <div class="flex flex-col gap-3 sm:flex-row">
                  <Field class="min-w-0 flex-1">
                    <FieldLabel>Icon</FieldLabel>
                    <Select name="icon" defaultValue="wallet">
                      <SelectTrigger class="w-full bg-(--ui-surface)">
                        <SelectValueIcon />
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <For each={accountIcons}>
                          {(icon) => (
                            <SelectItem value={icon}>
                              <SelectItemIcon>
                                <AccountIconGlyph icon={icon} class="size-4" />
                              </SelectItemIcon>
                              {accountIconLabels[icon]}
                            </SelectItem>
                          )}
                        </For>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field class="min-w-0 flex-1">
                    <FieldLabel>Color</FieldLabel>
                    <Select name="color" defaultValue={accountColors[8]}>
                      <SelectTrigger class="w-full bg-(--ui-surface)">
                        <SelectValueIcon />
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <For each={accountColors}>
                          {(color) => (
                            <SelectItem value={color}>
                              <SelectItemIcon>
                                <span
                                  class="inline-block size-3.5 rounded-full"
                                  style={{ 'background-color': color }}
                                />
                              </SelectItemIcon>
                              {accountColorNames[color]}
                            </SelectItem>
                          )}
                        </For>
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
              </Show>
            </div>

            <div class="flex flex-col gap-3 rounded-2xl bg-(--ui-background) p-4">
              <span class="text-xs font-semibold tracking-wider text-(--ui-muted-foreground) uppercase">
                2. Repayment terms
              </span>
              <SegmentedControl
                aria-label="Debt entry mode"
                value={vm.entryMode()}
                onValueChange={(next) => next && vm.setEntryMode(next)}
              >
                <SegmentedControlIndicator />
                <SegmentedControlItem value="monthly">Monthly amount</SegmentedControlItem>
                <SegmentedControlItem value="terms">Calculate from terms</SegmentedControlItem>
              </SegmentedControl>
              <Show
                when={vm.entryMode() === 'terms'}
                fallback={
                  <Show when={vm.formTerms()} keyed>
                    {(form) => (
                      <>
                        <CurrencyMoneyInput
                          name="installment"
                          label="Monthly payment"
                          help="Final amount you pay each month, including any interest or fees."
                          required
                          min={0}
                          currency={form.currency}
                          onCurrencyChange={(next) => vm.setCurrency(next)}
                        />
                        <Field>
                          <FieldLabelWithHelp
                            label="Tenor (months)"
                            help={`Usual: ${form.terms.tenors.join(', ')}. One time is 1.`}
                          />
                          <NumberInput
                            name="tenor"
                            required
                            min={1}
                            max={120}
                            defaultValue={form.terms.tenors[0] ?? 1}
                            onValueChange={(value) => vm.setTenor(value)}
                          >
                            <NumberInputGroup class="w-full">
                              <NumberInputControl class="w-full bg-(--ui-surface)" />
                            </NumberInputGroup>
                          </NumberInput>
                        </Field>
                      </>
                    )}
                  </Show>
                }
              >
                <Show when={vm.formTerms()} keyed>
                  {(form) => (
                    <>
                      <CurrencyMoneyInput
                        name="principal"
                        label="Principal"
                        required
                        min={0}
                        currency={form.currency}
                        onCurrencyChange={(next) => vm.setCurrency(next)}
                        onMinorUnitsChange={vm.setPrincipal}
                      />
                      <div class="flex flex-col gap-3 sm:flex-row">
                        <Field class="min-w-0 flex-1">
                          <FieldLabel>Flat rate per month</FieldLabel>
                          <PercentInput
                            name="ratePercent"
                            defaultValue={form.terms.monthlyRateBasisPoints / 100}
                            onChange={vm.setRatePercent}
                          />
                        </Field>
                        <Field class="flex-1">
                          <FieldLabelWithHelp
                            label="Tenor (months)"
                            help={`Usual: ${form.terms.tenors.join(', ')}. One time is 1.`}
                          />
                          <NumberInput
                            name="tenor"
                            required
                            min={1}
                            max={120}
                            defaultValue={form.terms.tenors[0] ?? 1}
                            onValueChange={(value) => vm.setTenor(value)}
                          >
                            <NumberInputGroup class="w-full">
                              <NumberInputControl class="w-full bg-(--ui-surface)" />
                            </NumberInputGroup>
                          </NumberInput>
                        </Field>
                      </div>
                      <Field>
                        <FieldLabelWithHelp
                          label="Admin fee"
                          help="Taken from the amount you receive."
                        />
                        <SegmentedControl
                          value={vm.feeKind()}
                          onValueChange={(next) => next && vm.setFeeKind(next)}
                        >
                          <SegmentedControlIndicator />
                          <SegmentedControlItem value="percent">Percentage</SegmentedControlItem>
                          <SegmentedControlItem value="fixed">Fixed amount</SegmentedControlItem>
                        </SegmentedControl>
                      </Field>
                      <Show
                        when={vm.feeKind() === 'percent'}
                        fallback={
                          <Field>
                            <MoneyInput
                              name="adminFeeAmount"
                              ariaLabel="Admin fee amount"
                              min={0}
                              currency={form.currency}
                              defaultMinorUnits={form.feeAmount}
                            />
                          </Field>
                        }
                      >
                        <Field>
                          <PercentInput
                            name="adminFeePercent"
                            ariaLabel="Admin fee percentage"
                            defaultValue={form.feePercent}
                          />
                        </Field>
                      </Show>
                      <Field>
                        <FieldLabel>Monthly fee</FieldLabel>
                        <MoneyInput
                          name="monthlyFee"
                          min={0}
                          currency={form.currency}
                          defaultMinorUnits={form.terms.monthlyFee}
                          onMinorUnitsChange={vm.setMonthlyFee}
                        />
                      </Field>
                      <Field>
                        <FieldLabelWithHelp
                          label="Installment"
                          help="(principal + principal × rate × tenor) ÷ tenor + monthly fee. Change it to match your bill."
                        />
                        <Show when={vm.installmentDefault()} keyed>
                          {(suggested) => (
                            <MoneyInput
                              name="installment"
                              min={0}
                              currency={suggested.currency}
                              defaultMinorUnits={suggested.amount}
                            />
                          )}
                        </Show>
                      </Field>
                    </>
                  )}
                </Show>
              </Show>
            </div>

            <div class="flex flex-col gap-3 rounded-2xl bg-(--ui-background) p-4">
              <span class="text-xs font-semibold tracking-wider text-(--ui-muted-foreground) uppercase">
                3. Schedule and disbursement
              </span>
              <div class="flex flex-col gap-3 sm:flex-row">
                <Field class="sm:w-32">
                  <FieldLabel>Due day</FieldLabel>
                  <NumberInput name="dueDay" required min={1} max={31} defaultValue={5}>
                    <NumberInputGroup class="w-full">
                      <NumberInputControl class="w-full bg-(--ui-surface)" />
                    </NumberInputGroup>
                  </NumberInput>
                </Field>
                <DateField
                  name="start"
                  label="Taken on"
                  required
                  defaultValue={page().today}
                  class="min-w-0 flex-1"
                />
              </div>
              <Field>
                <FieldLabelWithHelp
                  label="Disbursed to (optional)"
                  help="For a cash loan, records the principal minus the admin fee as an Income in Loan Disbursement."
                />
                <Select name="disbursedTo" defaultValue="none">
                  <SelectTrigger class="w-full bg-(--ui-surface)">
                    <SelectValueIcon />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Do not record an Income</SelectItem>
                    <For each={vm.usableAccounts()}>
                      {(account) => (
                        <SelectItem value={account.id}>
                          <SelectItemIcon>
                            <AccountBadge
                              size="sm"
                              preset={account.preset}
                              icon={account.icon}
                              color={account.color}
                            />
                          </SelectItemIcon>
                          {account.name} ({account.currency})
                        </SelectItem>
                      )}
                    </For>
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <FormMessage error={vm.error()} />
            <div class="flex justify-end gap-2 pt-1">
              <DialogClose class="rounded-full">Cancel</DialogClose>
              <Button
                type="submit"
                data-variant="accent"
                class="rounded-full px-5"
                disabled={vm.pending()}
              >
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={vm.paying() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.closePay();
          }
        }}
      >
        <DialogBackdrop />
        <DialogContent>
          <Show when={vm.paying()} keyed>
            {(current) => (
              <form
                class="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void vm.pay(event.currentTarget);
                }}
              >
                <DialogTitle>
                  Pay {current.debt.name} installment {current.installment.number}
                </DialogTitle>
                <DialogDescription>
                  Records {formatMoney(current.installment.amount, current.debt.currency)} as an
                  Expense in Debt Payment. Deleting that Expense marks the Installment unpaid.
                </DialogDescription>
                <Field>
                  <FieldLabel>Pay from</FieldLabel>
                  <Select
                    name="accountId"
                    required
                    placeholder="Choose an Account"
                    defaultValue={vm.usableAccounts()[0]?.id}
                  >
                    <SelectTrigger class="w-full">
                      <SelectValueIcon />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <For each={vm.usableAccounts()}>
                        {(account) => (
                          <SelectItem value={account.id}>
                            <SelectItemIcon>
                              <AccountBadge
                                size="sm"
                                preset={account.preset}
                                icon={account.icon}
                                color={account.color}
                              />
                            </SelectItemIcon>
                            {account.name} ({account.currency})
                          </SelectItem>
                        )}
                      </For>
                    </SelectContent>
                  </Select>
                </Field>
                <DateField name="date" label="Paid on" required defaultValue={page().today} />
                <FormMessage error={vm.error()} />
                <div class="flex justify-end gap-2 pt-1">
                  <DialogClose class="rounded-full">Cancel</DialogClose>
                  <Button
                    type="submit"
                    data-variant="accent"
                    class="rounded-full px-5"
                    disabled={vm.pending()}
                  >
                    Pay
                  </Button>
                </div>
              </form>
            )}
          </Show>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={vm.deleting() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.closeDelete();
          }
        }}
      >
        <AlertDialogBackdrop />
        <AlertDialogContent>
          <div class="flex flex-col gap-4">
            <AlertDialogTitle>Delete {vm.deleting()?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Its Installments go. Payments and the disbursement stay as Transactions.
            </AlertDialogDescription>
            <FormMessage error={vm.error()} />
            <div class="flex justify-end gap-2">
              <AlertDialogClose class="rounded-full">Cancel</AlertDialogClose>
              <Button
                data-variant="destructive"
                class="rounded-full px-5"
                disabled={vm.pending()}
                onClick={() => vm.confirmDelete()}
              >
                Delete
              </Button>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
