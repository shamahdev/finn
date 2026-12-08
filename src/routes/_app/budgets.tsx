import { Link, createFileRoute } from '@tanstack/solid-router';
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@ui-sdk/solid/alert-dialog';
import { Button } from '@ui-sdk/solid/button';
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@ui-sdk/solid/dialog';
import { Field, FieldLabel } from '@ui-sdk/solid/field';
import { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue } from '@ui-sdk/solid/meter';
import { Separator } from '@ui-sdk/solid/separator';
import { Toolbar } from '@ui-sdk/solid/toolbar';
import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';

import type {
  BudgetItemView,
  BudgetPaceStatus,
  BudgetStatus,
} from '../../domain/budget/budget-summary';
import { formatMoney } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { periodLabel, shiftPeriod } from '../../domain/period/period';
import { getBudgetsPage } from '../../presentation/budgets/budgets.functions';
import { createBudgetsViewModel } from '../../presentation/budgets/budgets.view-model';
import { CategorySelect } from '../../presentation/components/category-select';
import { FormMessage } from '../../presentation/components/form-message';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CornerDownRightIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '../../presentation/components/icons';
import { CurrencyMoneyInput, readMinorUnits } from '../../presentation/components/money-input';

export const Route = createFileRoute('/_app/budgets')({
  head: () => ({ meta: [{ title: 'Budgets · Finn' }] }),
  validateSearch: (search: { period?: unknown }): { period?: string } =>
    typeof search.period === 'string' && /^\d{4}-\d{2}$/.test(search.period)
      ? { period: search.period }
      : {},
  loaderDeps: ({ search }) => ({ period: search.period }),
  loader: ({ deps }) => getBudgetsPage({ data: { period: deps.period } }),
  component: BudgetsPage,
});

const compactDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

const statusLabel = (status: BudgetStatus | null) => {
  switch (status) {
    case 'over_budget':
      return 'Over budget';
    case 'near_limit':
      return 'Near limit';
    case 'on_track':
      return 'On track';
    default:
      return 'Unavailable';
  }
};

const statusBadgeClass = (status: BudgetStatus | null) => {
  switch (status) {
    case 'over_budget':
      return 'text-(--ui-destructive) font-medium';
    case 'near_limit':
      return 'text-amber-600 dark:text-amber-400 font-medium';
    case 'on_track':
      return 'text-(--ui-muted-foreground)';
    default:
      return 'text-(--ui-muted-foreground)';
  }
};

const meterIndicatorClass = (status: BudgetStatus | null) => {
  switch (status) {
    case 'over_budget':
      return 'bg-(--ui-destructive)';
    case 'near_limit':
      return 'bg-amber-500';
    default:
      return '';
  }
};

const paceLabel = (pace: BudgetPaceStatus | null) => {
  switch (pace) {
    case 'fast_pace':
      return 'Spending fast';
    case 'under_pace':
      return 'Under pace';
    case 'on_pace':
      return 'On pace';
    default:
      return null;
  }
};

const paceBadgeClass = (pace: BudgetPaceStatus | null) => {
  switch (pace) {
    case 'fast_pace':
      return 'bg-amber-500/12 text-amber-700';
    case 'under_pace':
      return 'bg-emerald-600/10 text-emerald-700';
    case 'on_pace':
      return 'bg-(--ui-muted) text-(--ui-muted-foreground)';
    default:
      return '';
  }
};

function BudgetRow(props: {
  item: BudgetItemView;
  readOnly: boolean;
  isCurrentPeriod: boolean;
  timeProgressPercent: number;
  indented?: boolean;
  pending: boolean;
  onEdit: (item: BudgetItemView) => void;
  onRemove: (item: BudgetItemView) => void;
}) {
  const spentText = () =>
    props.item.spent === null
      ? 'Unavailable'
      : `${formatMoney(props.item.spent, props.item.currency)} / ${formatMoney(props.item.limit, props.item.currency)}`;

  const remainingText = () => {
    if (props.item.remaining === null) {
      return 'Exchange rate unavailable';
    }
    if (props.item.remaining < 0) {
      return `${formatMoney(Math.abs(props.item.remaining), props.item.currency)} over`;
    }
    const base = `${formatMoney(props.item.remaining, props.item.currency)} left`;
    if (props.isCurrentPeriod && props.item.dailySafeToSpend !== null) {
      return `${base} · ${formatMoney(props.item.dailySafeToSpend, props.item.currency)}/day`;
    }
    return base;
  };

  return (
    <div class={props.indented ? 'flex flex-col gap-1.5 ps-6' : 'flex flex-col gap-1.5'}>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex min-w-0 items-center gap-1.5">
          <Show when={props.indented}>
            <CornerDownRightIcon class="size-3.5 shrink-0 text-(--ui-muted-foreground)" />
          </Show>
          <span
            class={
              props.indented ? 'truncate text-sm font-medium' : 'truncate text-base font-medium'
            }
          >
            {props.item.name}
          </span>
          <Show when={props.item.hidden}>
            <span class="rounded bg-(--ui-muted) px-1.5 py-0.5 text-xs text-(--ui-muted-foreground)">
              Hidden
            </span>
          </Show>
        </div>
        <div class="flex items-center gap-2 text-xs">
          <Show when={paceLabel(props.item.paceStatus)}>
            {(label) => (
              <span
                class={`rounded px-1.5 py-0.5 text-[11px] font-medium ${paceBadgeClass(props.item.paceStatus)}`}
              >
                {label()}
              </span>
            )}
          </Show>
          <span class={statusBadgeClass(props.item.status)}>
            {statusLabel(props.item.status)}
            <Show when={props.item.percent !== null}> ({props.item.percent}%)</Show>
          </span>
          <Show when={!props.readOnly}>
            <Button
              aria-label={`Edit budget for ${props.item.name}`}
              disabled={props.pending}
              onClick={() => props.onEdit(props.item)}
              class="h-7 px-2 text-xs"
            >
              <PencilIcon class="size-3.5" />
              Edit
            </Button>
            <Button
              aria-label={`Remove budget for ${props.item.name}`}
              disabled={props.pending}
              onClick={() => props.onRemove(props.item)}
              class="h-7 px-2 text-xs"
            >
              <TrashIcon class="size-3.5" />
            </Button>
          </Show>
        </div>
      </div>
      <Meter
        value={Math.min(props.item.spent ?? 0, props.item.limit)}
        min={0}
        max={props.item.limit}
        format={() => spentText()}
      >
        <MeterLabel class="text-xs text-(--ui-muted-foreground)">{remainingText()}</MeterLabel>
        <MeterValue class="text-xs tabular-nums" />
        <MeterTrack class="relative">
          <MeterIndicator class={meterIndicatorClass(props.item.status)} />
          <Show when={props.isCurrentPeriod}>
            <span
              aria-hidden="true"
              title={`Day pace (${props.timeProgressPercent}% of Period)`}
              style={{ left: `${props.timeProgressPercent}%` }}
              class="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-(--ui-foreground)/50"
            />
          </Show>
        </MeterTrack>
      </Meter>
    </div>
  );
}

function BudgetsPage() {
  const data = Route.useLoaderData();
  const navigate = Route.useNavigate();
  const vm = createBudgetsViewModel();
  const view = () => data().view;
  const prev = createMemo(() => shiftPeriod(view().period, -1, data().periodStartDay).key);
  const next = createMemo(() => shiftPeriod(view().period, 1, data().periodStartDay).key);

  const [selectedCategoryId, setSelectedCategoryId] = createSignal('');
  const [selectedCurrency, setSelectedCurrency] = createSignal<Currency>('IDR');

  createEffect(
    () => vm.editor(),
    (ed) => {
      if (ed) {
        setSelectedCategoryId(ed.categoryId);
        setSelectedCurrency(ed.currency);
      }
    },
  );

  const handleSave = (form: HTMLFormElement) => {
    const categoryId = selectedCategoryId();
    if (!categoryId) {
      return;
    }
    const currency = selectedCurrency();
    const amount = readMinorUnits(new FormData(form), 'amount', currency);
    void vm.submitBudget({
      categoryId,
      amount,
      currency,
      effectiveFrom: view().period.key,
    });
  };

  return (
    <div class="flex flex-col gap-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-col gap-1">
          <div class="flex items-center gap-2">
            <h1 class="text-2xl font-semibold">Budgets</h1>
            <Show when={view().isPastPeriod}>
              <span class="rounded bg-(--ui-muted) px-2 py-0.5 text-xs text-(--ui-muted-foreground)">
                Read-only history
              </span>
            </Show>
          </div>
          <p class="text-sm text-(--ui-muted-foreground)">
            {periodLabel(view().period)} ({compactDate(view().period.start)} –{' '}
            {compactDate(view().period.end)})
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <Toolbar aria-label="Period navigation" class="flex items-center gap-1">
            <Button
              aria-label="Previous period"
              onClick={() => void navigate({ search: { period: prev() } })}
            >
              <ChevronLeftIcon />
            </Button>
            <Button
              aria-label="Next period"
              onClick={() => void navigate({ search: { period: next() } })}
            >
              <ChevronRightIcon />
            </Button>
          </Toolbar>
          <Show when={!view().isPastPeriod}>
            <Button data-variant="solid" onClick={() => vm.openNew(view().defaultCurrency)}>
              <PlusIcon />
              Set budget
            </Button>
          </Show>
        </div>
      </div>

      <FormMessage error={vm.editor() || vm.removing() ? '' : vm.error()} />

      <section
        aria-labelledby="budget-summary-heading"
        class="flex flex-col gap-4 rounded-xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs sm:p-5"
      >
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="budget-summary-heading" class="text-base font-semibold">
            Period overview
          </h2>
          <Link
            to="/settings"
            search={{ tab: 'profile' }}
            class="text-xs text-(--ui-muted-foreground) underline underline-offset-4"
          >
            Warning at {view().warningThreshold}%
          </Link>
        </div>
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div class="flex flex-col">
            <span class="text-xs text-(--ui-muted-foreground)">Total budgeted</span>
            <span class="text-lg font-semibold tabular-nums">
              {view().totalBudgeted === null
                ? 'Unavailable'
                : formatMoney(view().totalBudgeted ?? 0, view().defaultCurrency)}
            </span>
          </div>
          <div class="flex flex-col">
            <span class="text-xs text-(--ui-muted-foreground)">Spent in budgeted</span>
            <span class="text-lg font-semibold tabular-nums">
              {view().totalSpent === null
                ? 'Unavailable'
                : formatMoney(view().totalSpent ?? 0, view().defaultCurrency)}
            </span>
          </div>
          <div class="flex flex-col">
            <span class="text-xs text-(--ui-muted-foreground)">Remaining</span>
            <span
              class={`text-lg font-semibold tabular-nums ${
                (view().totalRemaining ?? 0) < 0 ? 'text-(--ui-destructive)' : ''
              }`}
            >
              {view().totalRemaining === null
                ? 'Unavailable'
                : formatMoney(view().totalRemaining ?? 0, view().defaultCurrency)}
            </span>
          </div>
          <div class="flex flex-col">
            <span class="text-xs text-(--ui-muted-foreground)">
              {view().isCurrentPeriod
                ? `Safe to spend (${view().daysRemaining}d left)`
                : 'Daily allowance'}
            </span>
            <span class="text-lg font-semibold tabular-nums">
              {view().totalDailySafeToSpend === null
                ? 'Not active'
                : `${formatMoney(view().totalDailySafeToSpend ?? 0, view().defaultCurrency)}/day`}
            </span>
          </div>
        </div>
        <Show when={(view().totalBudgeted ?? 0) > 0}>
          <Meter
            value={Math.min(view().totalSpent ?? 0, view().totalBudgeted ?? 1)}
            min={0}
            max={view().totalBudgeted ?? 1}
            format={() =>
              view().totalPercent === null ? 'Unavailable' : `${view().totalPercent}%`
            }
          >
            <MeterLabel class="flex items-center gap-2 text-xs">
              <span class={statusBadgeClass(view().totalStatus)}>
                {statusLabel(view().totalStatus)}
              </span>
              <Show when={paceLabel(view().totalPaceStatus)}>
                {(label) => (
                  <span
                    class={`rounded px-1.5 py-0.5 text-[11px] font-medium ${paceBadgeClass(view().totalPaceStatus)}`}
                  >
                    {label()}
                  </span>
                )}
              </Show>
            </MeterLabel>
            <MeterValue class="text-xs tabular-nums" />
            <MeterTrack class="relative">
              <MeterIndicator class={meterIndicatorClass(view().totalStatus)} />
              <Show when={view().isCurrentPeriod}>
                <span
                  aria-hidden="true"
                  title={`Day ${view().daysElapsed} of ${view().totalDays} (${view().timeProgressPercent}%)`}
                  style={{ left: `${view().timeProgressPercent}%` }}
                  class="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-(--ui-foreground)/50"
                />
              </Show>
            </MeterTrack>
          </Meter>
        </Show>
      </section>

      <section aria-labelledby="category-budgets-heading" class="flex flex-col gap-3">
        <h2 id="category-budgets-heading" class="text-lg font-semibold">
          Category budgets
        </h2>
        <Show
          when={view().branches.length > 0}
          fallback={
            <div class="rounded-xl border border-(--ui-border) bg-(--ui-surface) p-6 text-center text-sm text-(--ui-muted-foreground) shadow-2xs">
              <p>No Budgets set for {periodLabel(view().period)}.</p>
              <Show when={!view().isPastPeriod}>
                <Button
                  data-variant="solid"
                  class="mt-3"
                  onClick={() => vm.openNew(view().defaultCurrency)}
                >
                  <PlusIcon />
                  Set your first budget
                </Button>
              </Show>
            </div>
          }
        >
          <div class="flex flex-col gap-3">
            <For each={view().branches}>
              {(branch) => (
                <div class="flex flex-col gap-3 rounded-xl border border-(--ui-border) bg-(--ui-surface) p-4 shadow-2xs">
                  <Show
                    when={branch.parentBudget}
                    fallback={
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-sm font-semibold text-(--ui-muted-foreground)">
                          {branch.name}
                        </span>
                        <Show when={!view().isPastPeriod}>
                          <Button
                            class="h-7 px-2 text-xs"
                            onClick={() => vm.openNew(view().defaultCurrency, branch.categoryId)}
                          >
                            <PlusIcon class="size-3.5" />
                            Set parent budget
                          </Button>
                        </Show>
                      </div>
                    }
                  >
                    {(parentBudget) => (
                      <BudgetRow
                        item={parentBudget()}
                        readOnly={view().isPastPeriod}
                        isCurrentPeriod={view().isCurrentPeriod}
                        timeProgressPercent={view().timeProgressPercent}
                        pending={vm.pending()}
                        onEdit={vm.openEdit}
                        onRemove={vm.startRemove}
                      />
                    )}
                  </Show>

                  <Show when={branch.childrenExceedParent && branch.parentBudget}>
                    {(parentBudget) => (
                      <p class="rounded-md bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                        Subcategory budgets total{' '}
                        {formatMoney(branch.childrenBudgetTotal ?? 0, parentBudget().currency)},
                        which exceeds the {branch.name} limit.
                      </p>
                    )}
                  </Show>

                  <Show when={branch.children.length > 0}>
                    <Separator />
                    <div class="flex flex-col gap-3">
                      <For each={branch.children}>
                        {(child) => (
                          <BudgetRow
                            item={child}
                            indented
                            readOnly={view().isPastPeriod}
                            isCurrentPeriod={view().isCurrentPeriod}
                            timeProgressPercent={view().timeProgressPercent}
                            pending={vm.pending()}
                            onEdit={vm.openEdit}
                            onRemove={vm.startRemove}
                          />
                        )}
                      </For>
                    </div>
                  </Show>
                </div>
              )}
            </For>
          </div>
        </Show>
      </section>

      <Show when={view().unbudgeted.length > 0}>
        <section aria-labelledby="unbudgeted-heading" class="flex flex-col gap-3">
          <h2 id="unbudgeted-heading" class="text-lg font-semibold">
            Unbudgeted spending
          </h2>
          <ul class="divide-y divide-(--ui-border) rounded-xl border border-(--ui-border) bg-(--ui-surface) shadow-2xs">
            <For each={view().unbudgeted}>
              {(item) => (
                <li class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div class="flex min-w-0 flex-col">
                    <span class="truncate font-medium">
                      {item.parentName ? `${item.parentName} / ${item.name}` : item.name}
                    </span>
                  </div>
                  <div class="flex items-center gap-3">
                    <span class="tabular-nums">{formatMoney(item.spent, item.currency)}</span>
                    <Show when={!view().isPastPeriod}>
                      <Button
                        class="h-7 px-2 text-xs"
                        onClick={() => vm.openNew(item.currency, item.categoryId)}
                      >
                        <PlusIcon class="size-3.5" />
                        Set budget
                      </Button>
                    </Show>
                  </div>
                </li>
              )}
            </For>
          </ul>
        </section>
      </Show>

      <Dialog
        open={vm.editor() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.closeEditor();
          }
        }}
      >
        <DialogBackdrop />
        <DialogContent>
          <Show when={vm.editor()}>
            {(ed) => (
              <form
                class="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  handleSave(event.currentTarget);
                }}
              >
                <DialogTitle>
                  {ed().amount !== undefined ? 'Edit budget' : 'Set budget'}
                </DialogTitle>
                <p class="text-sm text-(--ui-muted-foreground)">
                  Applies from {periodLabel(view().period)} onward without changing past Periods.
                </p>
                <Field>
                  <FieldLabel>Category</FieldLabel>
                  <CategorySelect
                    categories={data().categories}
                    kind="expense"
                    value={selectedCategoryId()}
                    onValueChange={(nextId) => setSelectedCategoryId(nextId ?? '')}
                    disabled={ed().lockedCategory}
                    required
                  />
                </Field>
                <CurrencyMoneyInput
                  name="amount"
                  label="Limit"
                  currency={selectedCurrency()}
                  onCurrencyChange={setSelectedCurrency}
                  defaultMinorUnits={ed().amount}
                  min={0.01}
                  required
                />
                <FormMessage error={vm.error()} />
                <div class="flex justify-end gap-2">
                  <DialogClose>Cancel</DialogClose>
                  <Button type="submit" data-variant="solid" disabled={vm.pending()}>
                    Save
                  </Button>
                </div>
              </form>
            )}
          </Show>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={vm.removing() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.cancelRemove();
          }
        }}
      >
        <AlertDialogBackdrop />
        <AlertDialogContent>
          <div class="flex flex-col gap-4">
            <AlertDialogTitle>Remove budget for {vm.removing()?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This stops the Budget from {periodLabel(view().period)} onward. Earlier Periods keep
              their history.
            </AlertDialogDescription>
            <FormMessage error={vm.error()} />
            <div class="flex justify-end gap-2">
              <AlertDialogClose>Cancel</AlertDialogClose>
              <Button
                data-variant="destructive"
                disabled={vm.pending()}
                onClick={() => void vm.confirmRemove(view().period.key)}
              >
                Remove
              </Button>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
