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
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuItemIcon,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/solid/menu';
import { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue } from '@ui-sdk/solid/meter';
import { Separator } from '@ui-sdk/solid/separator';
import { Toolbar, ToolbarButton } from '@ui-sdk/solid/toolbar';
import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';

import type {
  BudgetItemView,
  BudgetPaceStatus,
  BudgetStatus,
} from '../../domain/budget/budget-summary';
import type { Currency } from '../../domain/money/amounts';
import { periodLabel, shiftPeriod } from '../../domain/period/period';
import { getBudgetsPage } from '../../presentation/budgets/budgets.functions';
import { createBudgetsViewModel } from '../../presentation/budgets/budgets.view-model';
import {
  ActionSheet,
  ActionSheetHeader,
  ActionSheetSubmit,
} from '../../presentation/components/action-sheet';
import { CategorySelect } from '../../presentation/components/category-select';
import { FormMessage } from '../../presentation/components/form-message';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CornerDownRightIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  TargetIcon,
  TrashIcon,
} from '../../presentation/components/icons';
import { CurrencyMoneyInput, readMinorUnits } from '../../presentation/components/money-input';
import { usePrivacy } from '../../presentation/components/privacy-context';
import { EmptyState, PageHeader, StatusPill } from '../../presentation/components/ui-primitives';

export const Route = createFileRoute('/_app/budgets')({
  staticData: { title: 'Budgets' },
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

const statusMeta = (status: BudgetStatus | null) => {
  switch (status) {
    case 'over_budget':
      return { label: 'Over budget', tone: 'danger' as const };
    case 'near_limit':
      return { label: 'Near limit', tone: 'warning' as const };
    case 'on_track':
      return { label: 'On track', tone: 'positive' as const };
    default:
      return { label: 'Unavailable', tone: 'neutral' as const };
  }
};

const meterIndicatorClass = (status: BudgetStatus | null) => {
  switch (status) {
    case 'over_budget':
      return 'bg-(--finn-danger)';
    case 'near_limit':
      return 'bg-(--finn-warning-indicator)';
    default:
      return '';
  }
};

const remainingClass = (status: BudgetStatus | null) => {
  switch (status) {
    case 'over_budget':
      return 'text-(--finn-danger)';
    case 'near_limit':
      return 'text-(--finn-warning)';
    case 'on_track':
      return 'text-(--finn-positive)';
    default:
      return 'text-(--ui-muted-foreground)';
  }
};

const paceMeta = (pace: BudgetPaceStatus | null) => {
  switch (pace) {
    case 'fast_pace':
      return { label: 'Spending fast', tone: 'warning' as const };
    default:
      return null;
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
  const privacy = usePrivacy();
  const spentText = () =>
    props.item.spent === null
      ? 'Unavailable'
      : `${privacy.money(props.item.spent, props.item.currency)} / ${privacy.money(props.item.limit, props.item.currency)}`;

  // The amount already says when a Budget is over, so only one label is shown.
  const notice = () =>
    props.item.status === 'near_limit'
      ? statusMeta(props.item.status)
      : props.item.status === 'on_track'
        ? paceMeta(props.item.paceStatus)
        : null;

  return (
    <div class={props.indented ? 'flex flex-col gap-2 ps-4 sm:ps-6' : 'flex flex-col gap-2'}>
      <div class="flex flex-wrap items-start justify-between gap-x-2">
        <div class="flex min-h-8 max-w-full min-w-min flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
          <span class="flex min-w-0 items-center gap-1.5">
            <Show when={props.indented}>
              <CornerDownRightIcon class="size-3.5 shrink-0 text-(--ui-muted-foreground)" />
            </Show>
            <span
              class={`min-w-0 font-semibold wrap-break-word ${props.indented ? 'text-sm' : 'text-base'}`}
            >
              {props.item.name}
            </span>
          </span>
          <Show when={props.item.categoryName !== props.item.name}>
            <span class="truncate text-xs text-(--ui-muted-foreground)">
              {props.item.categoryName}
            </span>
          </Show>
          <Show when={props.item.hidden}>
            <StatusPill>Hidden</StatusPill>
          </Show>
          <Show when={notice()}>
            {(meta) => <StatusPill tone={meta().tone}>{meta().label}</StatusPill>}
          </Show>
        </div>

        <div class="ms-auto flex min-h-8 shrink-0 items-center gap-1.5 sm:gap-2">
          <span
            class={`text-end ${props.indented ? 'text-sm' : 'text-base'} ${remainingClass(props.item.status)}`}
          >
            <Show
              when={props.item.remaining !== null}
              fallback={<span class="text-xs">Exchange rate unavailable</span>}
            >
              <span class="money">
                {privacy.money(Math.abs(props.item.remaining ?? 0), props.item.currency)}
              </span>{' '}
              <span class="text-xs">{(props.item.remaining ?? 0) < 0 ? 'over' : 'left'}</span>
            </Show>
          </span>
          <Show when={!props.readOnly}>
            <Menu>
              <MenuTrigger
                aria-label={`Actions for ${props.item.name}`}
                disabled={props.pending}
                class="-me-1.5 flex size-8 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-(--ui-muted-foreground) hover:bg-(--ui-muted) hover:text-(--ui-foreground)"
              >
                <MoreHorizontalIcon class="size-4" />
              </MenuTrigger>
              <MenuContent align="end">
                <MenuItem onSelect={() => props.onEdit(props.item)}>
                  <MenuItemIcon>
                    <PencilIcon />
                  </MenuItemIcon>
                  Edit budget
                </MenuItem>
                <MenuSeparator />
                <MenuItem class="text-(--finn-danger)" onSelect={() => props.onRemove(props.item)}>
                  <MenuItemIcon>
                    <TrashIcon />
                  </MenuItemIcon>
                  Remove budget
                </MenuItem>
              </MenuContent>
            </Menu>
          </Show>
        </div>
      </div>

      <Meter
        value={Math.min(props.item.spent ?? 0, props.item.limit)}
        min={0}
        max={props.item.limit}
        format={() => spentText()}
      >
        <MeterLabel class="col-span-full flex flex-wrap justify-between gap-x-3 text-xs text-(--ui-muted-foreground)">
          <span class="money">
            {spentText()}
            <Show when={props.item.percent !== null}> ({props.item.percent}%)</Show>
          </span>
          <Show
            when={
              (props.item.remaining ?? 0) > 0 &&
              props.isCurrentPeriod &&
              props.item.dailySafeToSpend !== null
            }
          >
            <span class="money">
              {privacy.money(props.item.dailySafeToSpend ?? 0, props.item.currency)}/day
            </span>
          </Show>
        </MeterLabel>
        <MeterTrack class="relative">
          <MeterIndicator class={meterIndicatorClass(props.item.status)} />
          <Show when={props.isCurrentPeriod}>
            <span
              aria-hidden="true"
              title={`Day pace (${props.timeProgressPercent}% of Period)`}
              style={{ left: `${props.timeProgressPercent}%` }}
              class="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-(--ui-foreground)/60"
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
  const privacy = usePrivacy();
  const vm = createBudgetsViewModel();
  const view = () => data().view;
  const prev = createMemo(() => shiftPeriod(view().period, -1, data().periodStartDay).key);
  const next = createMemo(() => shiftPeriod(view().period, 1, data().periodStartDay).key);

  const [name, setName] = createSignal('');
  const [selectedCategoryId, setSelectedCategoryId] = createSignal('');
  const [selectedCurrency, setSelectedCurrency] = createSignal<Currency>('IDR');

  // A Category holds one Budget at a time.
  const budgetedCategoryIds = createMemo(() =>
    view().branches.flatMap((branch) =>
      [branch.parentBudget, ...branch.children].flatMap((item) => item?.categoryId ?? []),
    ),
  );

  const nameOf = (id: string | null) => data().categories.find((c) => c.id === id)?.name ?? '';

  // The name follows the Category until the User types their own.
  const chooseCategory = (nextId: string | null) => {
    if (name().trim() === '' || name() === nameOf(selectedCategoryId())) {
      setName(nameOf(nextId));
    }
    setSelectedCategoryId(nextId ?? '');
  };

  createEffect(
    () => vm.editor(),
    (ed) => {
      if (ed) {
        setName(ed.name);
        setSelectedCategoryId(ed.categoryId);
        setSelectedCurrency(ed.currency);
      }
    },
  );

  const handleSave = (form: HTMLFormElement) => {
    const currency = selectedCurrency();
    const amount = readMinorUnits(new FormData(form), 'amount', currency);
    void vm.submitBudget({
      name: name().trim(),
      categoryId: selectedCategoryId(),
      amount,
      currency,
      effectiveFrom: view().period.key,
    });
  };

  return (
    <div class="flex flex-col gap-6">
      <PageHeader
        badge={
          <Show when={view().isPastPeriod}>
            <StatusPill>Read-only history</StatusPill>
          </Show>
        }
        heading={periodLabel(view().period)}
        detail={`${compactDate(view().period.start)} to ${compactDate(view().period.end)}`}
        navigation={
          <Toolbar
            aria-label="Period navigation"
            class="flex items-center gap-0.5 rounded-full border border-(--ui-border) bg-(--ui-surface) p-0.5"
          >
            <ToolbarButton
              aria-label="Previous period"
              class="size-8 rounded-full border-0 p-0"
              onClick={() => void navigate({ search: { period: prev() } })}
            >
              <ChevronLeftIcon class="size-4" />
            </ToolbarButton>
            <Show when={!view().isCurrentPeriod}>
              <ToolbarButton
                class="h-8 rounded-full border-0 px-2.5 text-xs font-medium"
                onClick={() => void navigate({ search: {} })}
              >
                Current
              </ToolbarButton>
            </Show>
            <ToolbarButton
              aria-label="Next period"
              class="size-8 rounded-full border-0 p-0"
              onClick={() => void navigate({ search: { period: next() } })}
            >
              <ChevronRightIcon class="size-4" />
            </ToolbarButton>
          </Toolbar>
        }
        actions={
          <Show when={!view().isPastPeriod}>
            <Button
              data-variant="solid"
              class="h-9 w-full rounded-full px-4 text-sm sm:w-auto"
              onClick={() => vm.openNew(view().defaultCurrency)}
            >
              <PlusIcon class="size-4" />
              Set budget
            </Button>
          </Show>
        }
      />

      <FormMessage error={vm.editor() || vm.removing() ? '' : vm.error()} />

      <div
        class={
          view().branches.length > 0 || view().unbudgeted.length > 0 ? 'finn-split' : undefined
        }
      >
        <Show when={view().branches.length > 0}>
          <section
            aria-labelledby="budget-summary-heading"
            class="finn-card flex min-w-0 flex-col gap-5 p-4 sm:p-5"
          >
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="budget-summary-heading" class="text-base font-semibold">
                Period overview
              </h2>
              <Link
                to="/settings"
                search={{ tab: 'profile' }}
                hash="warning-threshold"
                class="text-xs font-medium text-(--ui-muted-foreground) underline underline-offset-4 hover:text-(--ui-foreground)"
              >
                Warning at {view().warningThreshold}%
              </Link>
            </div>

            <div class="grid grid-cols-2 gap-2.5 sm:gap-3">
              <div class="finn-inset flex min-w-0 flex-col gap-0.5 px-3.5 py-3 sm:px-4 lg:px-3">
                <span class="text-xs text-(--ui-muted-foreground)">Total budgeted</span>
                <span class="money text-base leading-snug wrap-anywhere sm:text-lg lg:text-base">
                  {view().totalBudgeted === null
                    ? 'Unavailable'
                    : privacy.money(view().totalBudgeted ?? 0, view().defaultCurrency)}
                </span>
              </div>
              <div class="finn-inset flex min-w-0 flex-col gap-0.5 px-3.5 py-3 sm:px-4 lg:px-3">
                <span class="text-xs text-(--ui-muted-foreground)">Spent in budgeted</span>
                <span class="money text-base leading-snug wrap-anywhere sm:text-lg lg:text-base">
                  {view().totalSpent === null
                    ? 'Unavailable'
                    : privacy.money(view().totalSpent ?? 0, view().defaultCurrency)}
                </span>
              </div>
              <div class="finn-inset flex min-w-0 flex-col gap-0.5 px-3.5 py-3 sm:px-4 lg:px-3">
                <span class="text-xs text-(--ui-muted-foreground)">Remaining</span>
                <span
                  class={`money text-base leading-snug wrap-anywhere sm:text-lg lg:text-base ${
                    (view().totalRemaining ?? 0) < 0
                      ? 'text-(--finn-danger)'
                      : 'text-(--finn-positive)'
                  }`}
                >
                  {view().totalRemaining === null
                    ? 'Unavailable'
                    : privacy.money(view().totalRemaining ?? 0, view().defaultCurrency)}
                </span>
              </div>
              <div class="flex min-w-0 flex-col gap-0.5 rounded-xl bg-(--ui-muted)/70 px-3.5 py-3 sm:px-4 lg:px-3">
                <span class="truncate text-xs font-medium lg:whitespace-normal text-(--ui-muted-foreground)">
                  {view().isCurrentPeriod
                    ? `Safe to spend (${view().daysRemaining}d left)`
                    : 'Daily allowance'}
                </span>
                <span class="money text-base leading-snug text-(--ui-foreground) wrap-anywhere sm:text-lg lg:text-base">
                  <Show when={view().totalDailySafeToSpend !== null} fallback="Not active">
                    {privacy.money(view().totalDailySafeToSpend ?? 0, view().defaultCurrency)}
                    <wbr />
                    /day
                  </Show>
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
                  <StatusPill tone={statusMeta(view().totalStatus).tone}>
                    {statusMeta(view().totalStatus).label}
                  </StatusPill>
                  <Show when={paceMeta(view().totalPaceStatus)}>
                    {(meta) => <StatusPill tone={meta().tone}>{meta().label}</StatusPill>}
                  </Show>
                </MeterLabel>
                <MeterValue class="money text-xs" />
                <MeterTrack class="relative">
                  <MeterIndicator class={meterIndicatorClass(view().totalStatus)} />
                  <Show when={view().isCurrentPeriod}>
                    <span
                      aria-hidden="true"
                      title={`Day ${view().daysElapsed} of ${view().totalDays} (${view().timeProgressPercent}%)`}
                      style={{ left: `${view().timeProgressPercent}%` }}
                      class="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-(--ui-foreground)/60"
                    />
                  </Show>
                </MeterTrack>
              </Meter>
            </Show>
          </section>
        </Show>

        <section
          aria-labelledby="budgets-heading"
          class="finn-split-main flex min-w-0 flex-col gap-3"
        >
          <h2 id="budgets-heading" class="text-base font-semibold">
            Your budgets
          </h2>
          <Show
            when={view().branches.length > 0}
            fallback={
              <EmptyState
                icon={<TargetIcon class="size-5" />}
                title={`No budgets set for ${periodLabel(view().period)}`}
                description="Set spending limits on categories to track your pace and daily safe-to-spend amount."
                action={
                  <Show when={!view().isPastPeriod}>
                    <Button
                      data-variant="solid"
                      class="h-9 rounded-full px-4"
                      onClick={() => vm.openNew(view().defaultCurrency)}
                    >
                      <PlusIcon class="size-4" />
                      Set your first budget
                    </Button>
                  </Show>
                }
              />
            }
          >
            <div class="flex flex-col gap-3">
              <For each={view().branches}>
                {(branch) => (
                  <div class="finn-card flex flex-col gap-4 p-4 sm:p-5">
                    <Show
                      when={branch.parentBudget}
                      fallback={
                        <div class="flex items-center justify-between gap-2">
                          <span class="text-sm font-semibold text-(--ui-muted-foreground)">
                            {branch.name}
                          </span>
                          <Show when={!view().isPastPeriod}>
                            <Button
                              class="h-8 rounded-full px-3 text-xs"
                              onClick={() => vm.openNew(view().defaultCurrency, branch)}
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
                        <p class="rounded-xl bg-(--finn-warning-bg) px-3.5 py-2 text-xs font-medium text-(--finn-warning)">
                          Subcategory budgets total{' '}
                          <span class="money">
                            {privacy.money(
                              branch.childrenBudgetTotal ?? 0,
                              parentBudget().currency,
                            )}
                          </span>
                          , which exceeds the {branch.name} limit.
                        </p>
                      )}
                    </Show>

                    <Show when={branch.children.length > 0}>
                      <Separator />
                      <div class="flex flex-col gap-4">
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
          <section aria-labelledby="unbudgeted-heading" class="flex min-w-0 flex-col gap-3">
            <h2 id="unbudgeted-heading" class="text-base font-semibold">
              Unbudgeted spending
            </h2>
            <ul class="finn-card divide-y divide-(--ui-border) overflow-hidden">
              <For each={view().unbudgeted}>
                {(item) => (
                  <li class="flex flex-wrap items-center justify-between gap-2 px-3.5 py-3 text-sm sm:gap-3 sm:px-4">
                    <span class="min-w-0 flex-1 truncate font-medium">
                      {item.parentName ? `${item.parentName} / ${item.name}` : item.name}
                    </span>
                    <div class="flex items-center gap-3">
                      <span class="money">{privacy.money(item.spent, item.currency)}</span>
                      <Show when={!view().isPastPeriod}>
                        <Button
                          class="h-8 rounded-full px-3 text-xs"
                          onClick={() => vm.openNew(item.currency, item)}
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
      </div>

      <ActionSheet
        open={vm.editor() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.closeEditor();
          }
        }}
      >
        <Show when={vm.editor()}>
          {(ed) => (
            <form
              class="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                handleSave(event.currentTarget);
              }}
            >
              <ActionSheetHeader>
                {ed().amount !== undefined ? 'Edit budget' : 'Set budget'}
              </ActionSheetHeader>
              <p class="text-sm text-(--ui-muted-foreground)">
                Applies from {periodLabel(view().period)} onward without changing past periods.
              </p>
              <Field name="name">
                <FieldLabel>Name</FieldLabel>
                <Input
                  required
                  maxlength={50}
                  placeholder="e.g. Eating out"
                  value={name()}
                  onValueChange={setName}
                />
                <FieldError match="valueMissing">Enter a name.</FieldError>
              </Field>
              <Field>
                <div class="flex items-center justify-between gap-2">
                  <FieldLabel>Category</FieldLabel>
                  <Show when={!ed().lockedCategory}>
                    <Link
                      to="/settings"
                      search={{ tab: 'categories' }}
                      onClick={() => vm.closeEditor()}
                      class="text-xs text-(--ui-muted-foreground) underline hover:text-(--ui-foreground)"
                    >
                      Manage categories
                    </Link>
                  </Show>
                </div>
                <CategorySelect
                  categories={data().categories}
                  kind="expense"
                  value={selectedCategoryId() || null}
                  onValueChange={chooseCategory}
                  excludeIds={ed().lockedCategory ? [] : budgetedCategoryIds()}
                  disabled={ed().lockedCategory}
                  required
                />
                <FieldError match="valueMissing">Choose a Category.</FieldError>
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
              <ActionSheetSubmit error={vm.error()} disabled={vm.pending()}>
                Save
              </ActionSheetSubmit>
            </form>
          )}
        </Show>
      </ActionSheet>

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
              <AlertDialogClose class="h-9 rounded-full px-4">Cancel</AlertDialogClose>
              <Button
                data-variant="destructive"
                class="h-9 rounded-full px-4"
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
