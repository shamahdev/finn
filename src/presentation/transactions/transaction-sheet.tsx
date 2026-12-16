import { Button } from '@ui-sdk/solid/button';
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
import { Tabs, TabsList, TabsPanel, TabsTab, TabsTabIcon } from '@ui-sdk/solid/tabs';
import { For, Show } from 'solid-js';

import type { Category } from '../../domain/category/category';
import { formatMoney } from '../../domain/money/amounts';
import { AccountBadge } from '../components/account-badge';
import { ActionSheet, ActionSheetClose, ActionSheetTitle } from '../components/action-sheet';
import { CategorySelect } from '../components/category-select';
import { DateField } from '../components/date-field';
import { FormMessage } from '../components/form-message';
import { FieldLabelWithHelp } from '../components/help-tooltip';
import {
  ArrowDownLeftIcon,
  ArrowLeftRightIcon,
  ArrowUpRightIcon,
  PlusIcon,
} from '../components/icons';
import { MoneyInput } from '../components/money-input';
import type { RecordKind, TransactionFormViewModel } from './transactions.view-model';

const parseNewKind = (value: unknown): RecordKind | undefined =>
  value === 'expense' || value === 'income' || value === 'transfer' ? value : undefined;

export function TransactionSheet(props: {
  vm: TransactionFormViewModel;
  categories: ReadonlyArray<Category>;
  rate: { idrPerUsd: number } | null;
  today: string;
  onAddAccount: () => void;
}) {
  const vm = () => props.vm;
  const canTransfer = () => vm().activeAccountCount() >= 2;
  const showTransferEmpty = () =>
    vm().kind() === 'transfer' && !canTransfer() && !vm().editedTransaction();

  const renderAccountSelect = (
    label: string,
    value: () => string | null,
    onChange: (next: string | null) => void,
  ) => (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Select required value={value()} onValueChange={onChange}>
        <SelectTrigger class="w-full">
          <SelectValueIcon />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <For each={vm().accountChoices()}>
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
  );

  const renderAmountField = (label: string) => (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Show when={vm().currencyOf(vm().accountId())} keyed>
        {(currency) => (
          <MoneyInput
            name="amount"
            required
            min={0}
            currency={currency}
            defaultMinorUnits={vm().amount() ?? vm().editedTransaction()?.amount}
            onMinorUnitsChange={vm().setAmount}
          />
        )}
      </Show>
      <FieldError match="valueMissing">Enter an amount.</FieldError>
    </Field>
  );

  const renderCategoryField = (kind: 'expense' | 'income') => (
    <Field>
      <FieldLabel>Category</FieldLabel>
      <CategorySelect
        categories={props.categories}
        kind={kind}
        name="categoryId"
        required
        placeholder="Choose one"
        defaultValue={(() => {
          const edited = vm().editedTransaction();
          return edited && 'categoryId' in edited && edited.kind === kind
            ? edited.categoryId
            : undefined;
        })()}
      />
      <FieldError match="valueMissing">Choose a Category.</FieldError>
    </Field>
  );

  return (
    <ActionSheet
      open={vm().editing() !== null}
      onOpenChange={(open) => {
        if (!open) {
          vm().closeEdit();
        }
      }}
    >
      <form
        class="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void vm().save(event.currentTarget);
        }}
      >
        <ActionSheetTitle>
          {vm().editedTransaction() ? 'Edit transaction' : 'Record transaction'}
        </ActionSheetTitle>

        <Show
          when={vm().editedTransaction()?.kind !== 'adjustment'}
          fallback={
            <Field>
              <FieldLabelWithHelp
                label="Change to the Balance"
                help="Use a negative amount to lower the Balance."
              />
              <MoneyInput
                name="amount"
                required
                currency={vm().currencyOf(vm().accountId())}
                defaultMinorUnits={vm().editedTransaction()?.amount}
              />
            </Field>
          }
        >
          <Tabs
            value={vm().kind()}
            onValueChange={(next) => {
              const parsed = parseNewKind(next);
              if (parsed && !vm().editedTransaction()) {
                vm().setKind(parsed);
              }
            }}
          >
            <TabsList aria-label="Transaction kind" class="grid w-full grid-cols-3">
              <TabsTab
                value="expense"
                disabled={vm().editedTransaction() !== null && vm().kind() !== 'expense'}
                class="justify-center"
              >
                <TabsTabIcon>
                  <ArrowUpRightIcon class="size-3.5" />
                </TabsTabIcon>
                Expense
              </TabsTab>
              <TabsTab
                value="income"
                disabled={vm().editedTransaction() !== null && vm().kind() !== 'income'}
                class="justify-center"
              >
                <TabsTabIcon>
                  <ArrowDownLeftIcon class="size-3.5" />
                </TabsTabIcon>
                Income
              </TabsTab>
              <TabsTab
                value="transfer"
                disabled={vm().editedTransaction() !== null && vm().kind() !== 'transfer'}
                class="justify-center"
              >
                <TabsTabIcon>
                  <ArrowLeftRightIcon class="size-3.5" />
                </TabsTabIcon>
                Transfer
              </TabsTab>
            </TabsList>

            <TabsPanel value="expense" class="flex flex-col gap-4 pt-4">
              {renderAccountSelect('Account', vm().accountId, vm().setAccountId)}
              {renderCategoryField('expense')}
              {renderAmountField('Amount')}
            </TabsPanel>

            <TabsPanel value="income" class="flex flex-col gap-4 pt-4">
              {renderAccountSelect('Account', vm().accountId, vm().setAccountId)}
              {renderCategoryField('income')}
              {renderAmountField('Amount')}
            </TabsPanel>

            <TabsPanel value="transfer" class="flex flex-col gap-4 pt-4">
              <Show
                when={canTransfer() || vm().editedTransaction()}
                fallback={
                  <div class="flex flex-col gap-3 rounded-2xl border border-(--ui-border) bg-(--ui-background) p-4 text-sm">
                    <p class="font-medium text-(--ui-foreground)">
                      Add a second Account to record a Transfer.
                    </p>
                    <p class="text-xs text-(--ui-muted-foreground)">
                      Transfers move money between two of your Accounts without counting as income
                      or spending.
                    </p>
                    <div>
                      <Button
                        type="button"
                        data-variant="solid"
                        class="h-9 rounded-full px-4 text-xs"
                        onClick={() => {
                          vm().closeEdit();
                          props.onAddAccount();
                        }}
                      >
                        <PlusIcon class="size-3.5" />
                        Add account
                      </Button>
                    </div>
                  </div>
                }
              >
                {renderAccountSelect('From', vm().accountId, vm().setAccountId)}
                {renderAccountSelect('To', vm().toAccountId, vm().setToAccountId)}
                {renderAmountField('Amount sent')}

                <Show when={vm().crossCurrency()}>
                  <div class="flex flex-col gap-3 rounded-2xl border border-(--ui-border) bg-(--ui-background) p-3.5">
                    <Show when={props.rate}>
                      {(rate) => (
                        <div class="flex items-center justify-between gap-2 text-xs">
                          <span class="font-medium text-(--ui-muted-foreground)">
                            Live Exchange rate
                          </span>
                          <span class="font-semibold text-(--ui-foreground) tabular-nums">
                            US$1 = {formatMoney(Math.round(rate().idrPerUsd), 'IDR')}
                          </span>
                        </div>
                      )}
                    </Show>
                    <Field>
                      <FieldLabelWithHelp
                        label="Amount received"
                        help="Prefilled from the latest Exchange rate. Change it to match what the bank paid."
                      />
                      <Show when={vm().receivedDefault()} keyed>
                        {(received) => (
                          <MoneyInput
                            name="toAmount"
                            required
                            min={0}
                            currency={received.currency}
                            defaultMinorUnits={received.amount}
                          />
                        )}
                      </Show>
                      <FieldError match="valueMissing">Enter the amount received.</FieldError>
                    </Field>
                  </div>
                </Show>

                <Field>
                  <FieldLabelWithHelp
                    label="Fee"
                    help="Recorded as an Expense in Admin Fees on the sending Account."
                  />
                  <Show when={vm().currencyOf(vm().accountId())} keyed>
                    {(currency) => (
                      <MoneyInput
                        name="fee"
                        min={0}
                        currency={currency}
                        defaultMinorUnits={(() => {
                          const edited = vm().editedTransaction();
                          return edited ? vm().feeOf(edited) : 0;
                        })()}
                      />
                    )}
                  </Show>
                </Field>
              </Show>
            </TabsPanel>
          </Tabs>

          <Show when={!showTransferEmpty()}>
            <DateField
              name="date"
              label="Date"
              required
              defaultValue={vm().editedTransaction()?.date ?? props.today}
            />
            <Field name="note">
              <FieldLabel>Note</FieldLabel>
              <Input
                maxlength={200}
                placeholder="Optional note"
                defaultValue={vm().editedTransaction()?.note ?? ''}
              />
            </Field>

            <FormMessage error={vm().error()} />
            <div class="flex justify-end gap-2 pt-1">
              <ActionSheetClose class="h-9 rounded-full px-4">Cancel</ActionSheetClose>
              <Button
                type="submit"
                data-variant="solid"
                class="h-9 rounded-full px-4"
                disabled={vm().pending()}
              >
                Save
              </Button>
            </div>
          </Show>
        </Show>

        <Show when={vm().editedTransaction()?.kind === 'adjustment'}>
          <DateField
            name="date"
            label="Date"
            required
            defaultValue={vm().editedTransaction()?.date ?? props.today}
          />
          <Field name="note">
            <FieldLabel>Note</FieldLabel>
            <Input maxlength={200} defaultValue={vm().editedTransaction()?.note ?? ''} />
          </Field>
          <FormMessage error={vm().error()} />
          <div class="flex justify-end gap-2 pt-1">
            <ActionSheetClose class="h-9 rounded-full px-4">Cancel</ActionSheetClose>
            <Button
              type="submit"
              data-variant="solid"
              class="h-9 rounded-full px-4"
              disabled={vm().pending()}
            >
              Save
            </Button>
          </div>
        </Show>
      </form>
    </ActionSheet>
  );
}
