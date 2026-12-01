import { createFileRoute } from '@tanstack/solid-router';
import { Button } from '@ui-sdk/solid/button';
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
import { NumberInput, NumberInputControl, NumberInputGroup } from '@ui-sdk/solid/number-input';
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
import { For, Show } from 'solid-js';

import {
  accountColorNames,
  accountColors,
  accountIconLabels,
  accountIcons,
} from '../../domain/account/account-presets';
import { lenderPresets } from '../../domain/debt/debt-terms';
import { currencies, formatMoney } from '../../domain/money/amounts';
import {
  AccountBadge,
  AccountIconGlyph,
  LenderBadge,
} from '../../presentation/components/account-badge';
import { FormMessage } from '../../presentation/components/form-message';
import { FieldLabelWithHelp, HelpTooltip } from '../../presentation/components/help-tooltip';
import {
  HandCoinsIcon,
  PlusIcon,
  SlidersHorizontalIcon,
  TrashIcon,
} from '../../presentation/components/icons';
import { MoneyInput } from '../../presentation/components/money-input';
import { getDebtsPage } from '../../presentation/debts/debts.functions';
import { createDebtsViewModel } from '../../presentation/debts/debts.view-model';

export const Route = createFileRoute('/_app/debts')({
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
  const vm = createDebtsViewModel(page);

  return (
    <div class="flex flex-col gap-8">
      <div class="flex items-center justify-between">
        <h1 class="text-2xl font-semibold">Debts</h1>
        <Button data-variant="solid" onClick={() => vm.openAdd()}>
          <PlusIcon />
          Add debt
        </Button>
      </div>
      <p class="flex items-center gap-1.5">
        <span>
          Net worth:{' '}
          <strong class="tabular-nums">
            {page().view.netWorth === null
              ? 'unknown until Finn has an IDR/USD Exchange rate'
              : formatMoney(page().view.netWorth ?? 0, 'IDR')}
          </strong>
        </span>
        <HelpTooltip label="About net worth">
          Account Balances minus Remaining debt, with USD converted at the latest Exchange rate.
        </HelpTooltip>
      </p>
      <FormMessage error={vm.adding() || vm.paying() || vm.deleting() ? '' : vm.error()} />

      <section class="flex flex-col gap-3" aria-labelledby="upcoming-heading">
        <h2 id="upcoming-heading" class="text-lg font-semibold">
          {page().view.groupedBy === 'payday' ? 'Installments by Payday' : 'Installments by Period'}
        </h2>
        <Show
          when={page().view.groups.length > 0}
          fallback={<p class="text-sm text-(--ui-muted-foreground)">No unpaid Installments.</p>}
        >
          <For each={page().view.groups}>
            {(group) => (
              <div class="flex flex-col gap-1">
                <h3 class="text-sm font-semibold">
                  {group.label} ·{' '}
                  {formatMoney(
                    group.items
                      .filter((i) => i.currency === 'IDR')
                      .reduce((s, i) => s + i.amount, 0),
                    'IDR',
                  )}
                </h3>
                <ul class="flex flex-col gap-1 text-sm">
                  <For each={group.items}>
                    {(item) => (
                      <li class="flex justify-between gap-4">
                        <span>
                          {item.debtName}, due {shortDate(item.dueDate)}
                          <Show when={item.overdue}>
                            <strong class="ms-2 text-(--ui-destructive)">Overdue</strong>
                          </Show>
                        </span>
                        <span class="tabular-nums">{formatMoney(item.amount, item.currency)}</span>
                      </li>
                    )}
                  </For>
                </ul>
              </div>
            )}
          </For>
        </Show>
      </section>

      <section class="flex flex-col gap-4" aria-labelledby="debts-heading">
        <h2 id="debts-heading" class="text-lg font-semibold">
          Debts
        </h2>
        <Show when={page().view.debts.length > 0} fallback={<p>No Debts.</p>}>
          <For each={page().view.debts}>
            {(debt) => (
              <article class="flex flex-col gap-2 rounded-lg border border-(--ui-border) p-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-3">
                    <LenderBadge lender={debt.lender} />
                    <h3 class="font-semibold">
                      {debt.name}
                      <Show when={debt.overdue > 0}>
                        <strong class="ms-2 text-sm text-(--ui-destructive)">
                          {debt.overdue} overdue
                        </strong>
                      </Show>
                    </h3>
                  </div>
                  <span class="text-sm tabular-nums">
                    {formatMoney(debt.remaining, debt.currency)} left of{' '}
                    {formatMoney(debt.total, debt.currency)}
                  </span>
                  <Button disabled={vm.pending()} onClick={() => vm.openDelete(debt)}>
                    <TrashIcon />
                    Delete
                  </Button>
                </div>
                <ul class="flex flex-col divide-y divide-(--ui-border) text-sm">
                  <For each={debt.installments}>
                    {(installment) => (
                      <li class="flex items-center gap-3 py-1">
                        <span class="w-10 text-(--ui-muted-foreground)">#{installment.number}</span>
                        <span class="flex-1">{shortDate(installment.dueDate)}</span>
                        <span class="tabular-nums">
                          {formatMoney(installment.amount, debt.currency)}
                        </span>
                        <Show
                          when={installment.paidBy === null}
                          fallback={<span class="w-20 text-end">Paid</span>}
                        >
                          <Button
                            class="w-20"
                            disabled={vm.pending()}
                            onClick={() => vm.openPay(debt, installment)}
                          >
                            <HandCoinsIcon />
                            Pay
                          </Button>
                        </Show>
                      </li>
                    )}
                  </For>
                </ul>
              </article>
            )}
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
            class="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void vm.save(event.currentTarget);
            }}
          >
            <DialogTitle>Add debt</DialogTitle>
            <Field>
              <FieldLabelWithHelp
                label="Lender"
                help="A Debt is not an Account, and taking one on is not a Transaction. Preset terms are starting values; check them against your contract."
              />
              <Select value={vm.lenderId()} onValueChange={(next) => next && vm.chooseLender(next)}>
                <SelectTrigger>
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
                <Input required maxlength={80} />
                <FieldError match="valueMissing">Enter the Lender name.</FieldError>
              </Field>
              <div class="flex gap-2">
                <Field class="flex-1">
                  <FieldLabel>Icon</FieldLabel>
                  <Select name="icon" defaultValue="wallet">
                    <SelectTrigger>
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
                <Field class="flex-1">
                  <FieldLabel>Colour</FieldLabel>
                  <Select name="color" defaultValue={accountColors[8]}>
                    <SelectTrigger>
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
            <Field>
              <FieldLabel>Currency</FieldLabel>
              <Select value={vm.currency()} onValueChange={(next) => next && vm.setCurrency(next)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <For each={currencies}>
                    {(currency) => <SelectItem value={currency}>{currency}</SelectItem>}
                  </For>
                </SelectContent>
              </Select>
            </Field>
            <Show when={vm.formTerms()} keyed>
              {(form) => (
                <>
                  <Field>
                    <FieldLabel>Principal</FieldLabel>
                    <MoneyInput
                      name="principal"
                      required
                      min={0}
                      currency={form.currency}
                      onMinorUnitsChange={vm.setPrincipal}
                    />
                  </Field>
                  <div class="flex gap-2">
                    <Field class="flex-1">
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
                          <NumberInputControl class="w-full" />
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
                </>
              )}
            </Show>
            <div class="flex gap-2">
              <Field class="w-32">
                <FieldLabel>Due day</FieldLabel>
                <NumberInput name="dueDay" required min={1} max={31} defaultValue={5}>
                  <NumberInputGroup class="w-full">
                    <NumberInputControl class="w-full" />
                  </NumberInputGroup>
                </NumberInput>
              </Field>
              <Field name="start" class="flex-1">
                <FieldLabel>Taken on</FieldLabel>
                <Input type="date" required defaultValue={page().today} />
              </Field>
            </div>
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
            <Field>
              <FieldLabelWithHelp
                label="Disbursed to (optional)"
                help="For a cash loan: records the principal minus the admin fee as an Income in Loan Disbursement."
              />
              <Select name="disbursedTo" defaultValue="none">
                <SelectTrigger>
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
            <FormMessage error={vm.error()} />
            <div class="flex justify-end gap-2">
              <DialogClose>Cancel</DialogClose>
              <Button type="submit" data-variant="solid" disabled={vm.pending()}>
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
                  <Select name="accountId" required placeholder="Choose an Account">
                    <SelectTrigger>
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
                <Field name="date">
                  <FieldLabel>Paid on</FieldLabel>
                  <Input type="date" required defaultValue={page().today} />
                </Field>
                <FormMessage error={vm.error()} />
                <div class="flex justify-end gap-2">
                  <DialogClose>Cancel</DialogClose>
                  <Button type="submit" data-variant="solid" disabled={vm.pending()}>
                    Pay
                  </Button>
                </div>
              </form>
            )}
          </Show>
        </DialogContent>
      </Dialog>

      <Dialog
        open={vm.deleting() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.closeDelete();
          }
        }}
      >
        <DialogBackdrop />
        <DialogContent>
          <div class="flex flex-col gap-4">
            <DialogTitle>Delete {vm.deleting()?.name}?</DialogTitle>
            <DialogDescription>
              Its Installments go. Payments and the disbursement stay as Transactions.
            </DialogDescription>
            <FormMessage error={vm.error()} />
            <div class="flex justify-end gap-2">
              <DialogClose>Cancel</DialogClose>
              <Button
                data-variant="solid"
                disabled={vm.pending()}
                onClick={() => vm.confirmDelete()}
              >
                Delete
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
