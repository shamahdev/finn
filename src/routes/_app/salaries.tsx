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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIcon,
  SelectTrigger,
  SelectValue,
  SelectValueIcon,
} from '@ui-sdk/solid/select';
import { Switch, SwitchThumb } from '@ui-sdk/solid/switch';
import { For, Show } from 'solid-js';

import { currencies, formatMoney } from '../../domain/money/amounts';
import { describeFrequency } from '../../domain/schedule/recurrence';
import { AccountBadge } from '../../presentation/components/account-badge';
import { FormMessage } from '../../presentation/components/form-message';
import { FrequencyField } from '../../presentation/components/frequency-field';
import { FieldLabelWithHelp, HelpTooltip } from '../../presentation/components/help-tooltip';
import { PencilIcon, PlusIcon, TrashIcon } from '../../presentation/components/icons';
import { MoneyInput } from '../../presentation/components/money-input';
import { getSalariesPage } from '../../presentation/salaries/salaries.functions';
import { createSalariesViewModel } from '../../presentation/salaries/salaries.view-model';

export const Route = createFileRoute('/_app/salaries')({
  head: () => ({ meta: [{ title: 'Salaries · Finn' }] }),
  loader: () => getSalariesPage(),
  component: Salaries,
});

const longDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

function Salaries() {
  const page = Route.useLoaderData();
  const vm = createSalariesViewModel(page);

  return (
    <div class="flex flex-col gap-8">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <h1 class="text-2xl font-semibold">Salaries</h1>
          <HelpTooltip label="About salaries">
            Recorded as an Income in Salary on each Payday at midnight in Jakarta.
          </HelpTooltip>
        </div>
        <Button
          data-variant="solid"
          disabled={page().accounts.every((a) => a.archived)}
          onClick={() => vm.openNew()}
        >
          <PlusIcon />
          Add salary
        </Button>
      </div>
      <FormMessage error={vm.editing() || vm.deleting() ? '' : vm.error()} />

      <Show when={page().salaries.length > 0} fallback={<p>No Salaries yet.</p>}>
        <ul class="flex flex-col divide-y divide-(--ui-border) rounded-lg border border-(--ui-border)">
          <For each={page().salaries}>
            {(salary) => (
              <li class="flex flex-wrap items-center gap-3 px-3 py-2">
                <span class="flex flex-1 flex-col">
                  <span>{salary.name}</span>
                  <span class="text-xs text-(--ui-muted-foreground)">
                    {describeFrequency(salary.frequency)} ·{' '}
                    {vm.accountNamed(salary.accountId)?.name} ·{' '}
                    {salary.nextPayday
                      ? `next Payday ${longDate(salary.nextPayday.date)}`
                      : 'ended'}
                  </span>
                </span>
                <span class="tabular-nums">{formatMoney(salary.amount, salary.currency)}</span>
                <Button disabled={vm.pending()} onClick={() => vm.openEdit(salary)}>
                  <PencilIcon />
                  Edit
                </Button>
                <Button disabled={vm.pending()} onClick={() => vm.openDelete(salary)}>
                  <TrashIcon />
                  Delete
                </Button>
              </li>
            )}
          </For>
        </ul>
      </Show>

      <Dialog
        open={vm.editing() !== null}
        onOpenChange={(open) => {
          if (!open) {
            vm.closeEdit();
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
            <DialogTitle>{vm.edited() ? 'Edit salary' : 'Add salary'}</DialogTitle>
            <Show when={vm.edited()}>
              <DialogDescription>
                Changes apply to the next Paydays. Incomes already recorded keep their dates and
                amounts.
              </DialogDescription>
            </Show>
            <Field name="name">
              <FieldLabel>Name</FieldLabel>
              <Input required maxlength={80} defaultValue={vm.edited()?.name ?? ''} />
              <FieldError match="valueMissing">Enter a name.</FieldError>
            </Field>
            <Field>
              <FieldLabel>Paid into</FieldLabel>
              <Select
                name="accountId"
                required
                placeholder="Choose an Account"
                defaultValue={vm.edited()?.accountId}
              >
                <SelectTrigger>
                  <SelectValueIcon />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <For each={vm.accountChoices()}>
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
            <Field>
              <FieldLabelWithHelp
                label="Take-home pay"
                help="The amount that reaches the Account, after tax."
              />
              <Show when={vm.currency()} keyed>
                {(currency) => (
                  <MoneyInput
                    name="amount"
                    required
                    min={0}
                    currency={currency}
                    defaultMinorUnits={vm.edited()?.amount}
                  />
                )}
              </Show>
            </Field>
            <Show when={vm.editing()} keyed>
              {(state) => (
                <FrequencyField
                  defaultFrequency={state === 'new' ? { unit: 'month', every: 1 } : state.frequency}
                />
              )}
            </Show>
            <Field name="start">
              <FieldLabelWithHelp
                label="First Payday"
                help="Paydays are recorded from today on. Earlier ones are not backfilled."
              />
              <Input type="date" required defaultValue={vm.edited()?.start ?? page().today} />
            </Field>
            <Field name="end">
              <FieldLabel>End date (optional)</FieldLabel>
              <Input type="date" defaultValue={vm.edited()?.end ?? ''} />
            </Field>
            <label class="flex items-center justify-between gap-3 text-sm">
              If on a weekend, move to the Friday before
              <Switch checked={vm.moveWeekend()} onCheckedChange={vm.setMoveWeekend}>
                <SwitchThumb />
              </Switch>
            </label>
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
              Finn stops recording its Paydays. The Incomes it already recorded stay.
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
