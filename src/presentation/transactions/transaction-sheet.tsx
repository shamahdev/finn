import { Button } from '@ui-sdk/solid/button';
import { Field, FieldError, FieldLabel } from '@ui-sdk/solid/field';
import { Input } from '@ui-sdk/solid/input';
import { Tabs, TabsIndicator, TabsList, TabsPanel, TabsTab, TabsTabIcon } from '@ui-sdk/solid/tabs';
import { For, Show, createEffect, createSignal, untrack } from 'solid-js';

import type { Category } from '../../domain/category/category';
import { formatMoney } from '../../domain/money/amounts';
import { AccountPicker } from '../components/account-picker';
import { ActionSheet, ActionSheetHeader, ActionSheetSubmit } from '../components/action-sheet';
import { CategorySelect } from '../components/category-select';
import { DateField } from '../components/date-field';
import { FieldLabelWithHelp } from '../components/help-tooltip';
import {
  ArrowDownLeftIcon,
  ArrowLeftRightIcon,
  ArrowUpRightIcon,
  PlusIcon,
} from '../components/icons';
import { MoneyInput } from '../components/money-input';
import {
  RECORD_KINDS,
  SWIPE_EASING,
  adjacentItem,
  animateElement,
  attachHorizontalSwipe,
  clearSwipeStyles,
  directionBetween,
  prefersReducedMotion,
  readTranslateX,
} from '../components/swipe';
import type { SwipeDirection } from '../components/swipe';
import { AmountField } from './amount-field';
import type { RecordKind, TransactionFormViewModel } from './transactions.view-model';

const parseNewKind = (value: unknown): RecordKind | undefined =>
  value === 'expense' || value === 'income' || value === 'transfer' ? value : undefined;

// A Category picker with the most used Categories one tap away.
function CategoryField(props: {
  vm: TransactionFormViewModel;
  categories: ReadonlyArray<Category>;
  kind: 'expense' | 'income';
  initial: string | null;
}) {
  const [value, setValue] = createSignal(untrack(() => props.initial));

  return (
    <div class="flex flex-col gap-2">
      <Field>
        <FieldLabel>Category</FieldLabel>
        <CategorySelect
          categories={props.categories}
          kind={props.kind}
          name="categoryId"
          required
          includeId={props.initial}
          value={value()}
          onValueChange={setValue}
        />
        <FieldError match="valueMissing">Choose a Category.</FieldError>
      </Field>
      <Show when={props.vm.frequentCategories().length > 0}>
        <div role="group" aria-label="Most used categories" class="flex flex-wrap gap-1.5">
          <For each={props.vm.frequentCategories()}>
            {(category) => (
              <button
                type="button"
                aria-pressed={value() === category.id ? 'true' : 'false'}
                class="min-h-9 max-w-full truncate rounded-full bg-(--ui-muted) px-3.5 text-xs font-medium text-(--ui-muted-foreground) transition-colors hover:text-(--ui-foreground) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-ring-border) aria-pressed:bg-(--ui-primary) aria-pressed:text-(--ui-primary-foreground)"
                onClick={() => setValue(category.id)}
              >
                {category.name}
              </button>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}

export function TransactionSheet(props: {
  vm: TransactionFormViewModel;
  categories: ReadonlyArray<Category>;
  rate: { idrPerUsd: number } | null;
  today: string;
  onAddAccount: () => void;
}) {
  const vm = () => props.vm;
  const date = () => {
    const chosen = vm().date();
    return chosen === undefined ? props.today : chosen;
  };
  const canTransfer = () => vm().activeAccountCount() >= 2;
  const showTransferEmpty = () =>
    vm().kind() === 'transfer' && !canTransfer() && !vm().editedTransaction();

  const [swipeSurface, setSwipeSurface] = createSignal<HTMLDivElement | null>(null);
  const [tabsListEl, setTabsListEl] = createSignal<HTMLElement | null>(null);
  const [indicatorEl, setIndicatorEl] = createSignal<HTMLElement | null>(null);
  const [panelTrackEl, setPanelTrackEl] = createSignal<HTMLDivElement | null>(null);

  let panelAnimation: Animation | null = null;
  let indicatorAnimation: Animation | null = null;

  const cancelPanelAnimation = (el: HTMLElement) => {
    if (panelAnimation) {
      panelAnimation.cancel();
      panelAnimation = null;
    }
    clearSwipeStyles(el);
  };

  const cancelIndicatorAnimation = (el: HTMLElement) => {
    if (indicatorAnimation) {
      indicatorAnimation.cancel();
      indicatorAnimation = null;
    }
    clearSwipeStyles(el);
  };

  const snapPanelBack = () => {
    const panel = panelTrackEl();
    if (panel) {
      const startX = readTranslateX(panel);
      const startOpacity = window.getComputedStyle(panel).opacity || '1';
      cancelPanelAnimation(panel);
      if (!prefersReducedMotion()) {
        panel.style.willChange = 'transform, opacity';
        panelAnimation = animateElement(
          panel,
          [
            { transform: `translate3d(${startX}px, 0, 0)`, opacity: startOpacity },
            { transform: 'translate3d(0, 0, 0)', opacity: '1' },
          ],
          { duration: 200, easing: SWIPE_EASING },
          () => {
            panelAnimation = null;
            clearSwipeStyles(panel);
          },
        );
      }
    }
    const indicator = indicatorEl();
    if (indicator) {
      const startX = readTranslateX(indicator);
      cancelIndicatorAnimation(indicator);
      if (!prefersReducedMotion() && startX !== 0) {
        indicator.style.willChange = 'transform';
        indicatorAnimation = animateElement(
          indicator,
          [{ transform: `translate3d(${startX}px, 0, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
          { duration: 200, easing: SWIPE_EASING },
          () => {
            indicatorAnimation = null;
            clearSwipeStyles(indicator);
          },
        );
      }
    }
  };

  const animatePanelEnter = (direction: SwipeDirection) => {
    const panel = panelTrackEl();
    if (!panel) {
      return;
    }
    cancelPanelAnimation(panel);
    if (prefersReducedMotion()) {
      return;
    }
    panel.style.willChange = 'transform, opacity';
    panelAnimation = animateElement(
      panel,
      [
        { transform: `translate3d(${-direction * 32}px, 0, 0)`, opacity: '0.55' },
        { transform: 'translate3d(0, 0, 0)', opacity: '1' },
      ],
      { duration: 200, easing: SWIPE_EASING },
      () => {
        panelAnimation = null;
        clearSwipeStyles(panel);
      },
    );
  };

  createEffect(swipeSurface, (surface) => {
    if (!surface) {
      return;
    }
    return attachHorizontalSwipe(surface, {
      enabled: () => vm().editedTransaction() === null,
      edgeGuardPx: 16,
      distanceThreshold: (width) => Math.min(width * 0.25, 88),
      canGoPrevious: () => adjacentItem(RECORD_KINDS, vm().kind(), 1) !== null,
      canGoNext: () => adjacentItem(RECORD_KINDS, vm().kind(), -1) !== null,
      onStart: () => {
        const panel = panelTrackEl();
        if (panel) {
          const currentX = readTranslateX(panel);
          cancelPanelAnimation(panel);
          panel.style.willChange = 'transform, opacity';
          if (currentX !== 0) {
            panel.style.transform = `translate3d(${currentX}px, 0, 0)`;
          }
        }
        const indicator = indicatorEl();
        if (indicator) {
          const currentX = readTranslateX(indicator);
          cancelIndicatorAnimation(indicator);
          indicator.style.transition = 'none';
          indicator.style.willChange = 'transform';
          if (currentX !== 0) {
            indicator.style.transform = `translate3d(${currentX}px, 0, 0)`;
          }
        }
      },
      onMove: (offset, _dx, width) => {
        const ratio = Math.min(Math.abs(offset) / Math.max(width, 1), 1);
        const panel = panelTrackEl();
        if (panel) {
          panel.style.transform = `translate3d(${offset}px, 0, 0)`;
          panel.style.opacity = String(1 - ratio * 0.35);
        }
        const indicator = indicatorEl();
        const list = tabsListEl();
        if (indicator && list) {
          const progress = Math.max(-1, Math.min(1, -offset / Math.max(width, 1)));
          const tabWidth = list.clientWidth / RECORD_KINDS.length;
          indicator.style.transform = `translate3d(${progress * tabWidth}px, 0, 0)`;
        }
      },
      onEnd: (commit) => {
        if (commit === 0) {
          snapPanelBack();
          return;
        }
        const nextKind = adjacentItem(RECORD_KINDS, vm().kind(), commit);
        if (!nextKind || vm().editedTransaction()) {
          snapPanelBack();
          return;
        }
        const indicator = indicatorEl();
        if (indicator) {
          const startX = readTranslateX(indicator);
          cancelIndicatorAnimation(indicator);
          if (!prefersReducedMotion() && startX !== 0) {
            indicator.style.willChange = 'transform';
            indicatorAnimation = animateElement(
              indicator,
              [
                { transform: `translate3d(${startX}px, 0, 0)` },
                { transform: 'translate3d(0, 0, 0)' },
              ],
              { duration: 200, easing: SWIPE_EASING },
              () => {
                indicatorAnimation = null;
                clearSwipeStyles(indicator);
              },
            );
          }
        }
        vm().setKind(nextKind);
        animatePanelEnter(commit);
      },
      onCancel: () => {
        snapPanelBack();
      },
    });
  });

  const renderAccountSelect = (
    label: string,
    value: () => string | null,
    onChange: (next: string | null) => void,
  ) => (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <AccountPicker
        required
        accounts={vm().accountChoices()}
        value={value()}
        onValueChange={onChange}
      />
      <FieldError match="valueMissing">Choose an Account.</FieldError>
    </Field>
  );

  const renderCategoryField = (kind: 'expense' | 'income') => (
    <Show when={vm().prefill()} keyed>
      {({ template }) => {
        const source = template ?? vm().editedTransaction();
        return (
          <CategoryField
            vm={vm()}
            categories={props.categories}
            kind={kind}
            initial={
              source && 'categoryId' in source && source.kind === kind ? source.categoryId : null
            }
          />
        );
      }}
    </Show>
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
          if (showTransferEmpty()) {
            return;
          }
          void vm().save(event.currentTarget);
        }}
      >
        <ActionSheetHeader>
          {vm().editedTransaction() ? 'Edit transaction' : 'Record transaction'}
        </ActionSheetHeader>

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
          <div ref={setSwipeSurface} class="flex flex-col gap-4 overflow-x-clip">
            <AmountField vm={vm()} label={vm().kind() === 'transfer' ? 'Amount sent' : 'Amount'} />
            <Tabs
              value={vm().kind()}
              onValueChange={(next) => {
                const parsed = parseNewKind(next);
                if (parsed && !vm().editedTransaction()) {
                  const prev = vm().kind();
                  vm().setKind(parsed);
                  const dir = directionBetween(RECORD_KINDS, prev, parsed);
                  if (dir) {
                    animatePanelEnter(dir);
                  }
                }
              }}
            >
              <TabsList
                ref={setTabsListEl}
                aria-label="Transaction kind"
                class="relative grid w-full grid-cols-3"
              >
                <TabsTab
                  value="expense"
                  disabled={vm().editedTransaction() !== null && vm().kind() !== 'expense'}
                  class="justify-center data-selected:border-transparent"
                >
                  <TabsTabIcon>
                    <ArrowUpRightIcon class="size-3.5" />
                  </TabsTabIcon>
                  Expense
                </TabsTab>
                <TabsTab
                  value="income"
                  disabled={vm().editedTransaction() !== null && vm().kind() !== 'income'}
                  class="justify-center data-selected:border-transparent"
                >
                  <TabsTabIcon>
                    <ArrowDownLeftIcon class="size-3.5" />
                  </TabsTabIcon>
                  Income
                </TabsTab>
                <TabsTab
                  value="transfer"
                  disabled={vm().editedTransaction() !== null && vm().kind() !== 'transfer'}
                  class="justify-center data-selected:border-transparent"
                >
                  <TabsTabIcon>
                    <ArrowLeftRightIcon class="size-3.5" />
                  </TabsTabIcon>
                  Transfer
                </TabsTab>
                <TabsIndicator ref={setIndicatorEl} class="transaction-tabs-indicator" />
              </TabsList>

              <div ref={setPanelTrackEl} class="touch-pan-y">
                <TabsPanel value="expense" class="flex flex-col gap-4 pt-4">
                  {renderCategoryField('expense')}
                </TabsPanel>

                <TabsPanel value="income" class="flex flex-col gap-4 pt-4">
                  {renderCategoryField('income')}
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
                          Transfers move money between two of your Accounts without counting as
                          income or spending.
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
                    <div class="grid gap-4 sm:grid-cols-2">
                      {renderAccountSelect('From', vm().accountId, vm().setAccountId)}
                      {renderAccountSelect('To', vm().toAccountId, vm().setToAccountId)}
                    </div>

                    <Show when={vm().crossCurrency()}>
                      <div class="flex flex-col gap-3 rounded-2xl border border-(--ui-border) bg-(--ui-background) p-3.5">
                        <Show when={props.rate}>
                          {(rate) => (
                            <div class="flex items-center justify-between gap-2 text-xs">
                              <span class="font-medium text-(--ui-muted-foreground)">
                                Live Exchange rate
                              </span>
                              <span class="money text-(--ui-foreground)">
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
              </div>
            </Tabs>

            <Show when={!showTransferEmpty()}>
              <div
                class={`grid gap-4 ${vm().kind() === 'transfer' ? '' : 'sm:grid-cols-[3fr_2fr]'}`}
              >
                <Show when={vm().kind() !== 'transfer'}>
                  {renderAccountSelect('Account', vm().accountId, vm().setAccountId)}
                </Show>
                <DateField
                  name="date"
                  label="Date"
                  required
                  today={props.today}
                  value={date()}
                  onValueChange={vm().setDate}
                  days={vm().days()}
                  onDaysChange={vm().setDays}
                  onSeveralChange={
                    vm().editing() === 'new' && vm().kind() !== 'transfer'
                      ? (several) => vm().pickSeveralDays(several, date())
                      : undefined
                  }
                />
              </div>
              <Field name="note">
                <FieldLabel>Note</FieldLabel>
                <Show when={vm().prefill()} keyed>
                  {({ template }) => (
                    <Input
                      maxlength={200}
                      placeholder="Optional note"
                      defaultValue={template?.note ?? vm().editedTransaction()?.note ?? ''}
                    />
                  )}
                </Show>
              </Field>

              <ActionSheetSubmit
                error={vm().error()}
                disabled={vm().pending() || vm().days()?.length === 0}
              >
                {(vm().days()?.length ?? 0) > 1 ? `Save on ${vm().days()?.length} days` : 'Save'}
              </ActionSheetSubmit>
            </Show>
          </div>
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
          <ActionSheetSubmit error={vm().error()} disabled={vm().pending()}>
            Save
          </ActionSheetSubmit>
        </Show>
      </form>
    </ActionSheet>
  );
}
