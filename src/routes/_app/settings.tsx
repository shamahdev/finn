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
import { Field, FieldLabel } from '@ui-sdk/solid/field';
import { NumberInput, NumberInputControl, NumberInputGroup } from '@ui-sdk/solid/number-input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/solid/select';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/solid/tabs';
import { For, Show, createSignal } from 'solid-js';

import { currencies, formatMoney } from '../../domain/money/amounts';
import { FormMessage } from '../../presentation/components/form-message';
import { FieldLabelWithHelp, HelpTooltip } from '../../presentation/components/help-tooltip';
import { ChevronRightIcon, LogOutIcon } from '../../presentation/components/icons';
import { TemplateCombobox } from '../../presentation/components/template-combobox';
import { createHomeViewModel } from '../../presentation/home/home.view-model';
import { AgentConnectionSection } from '../../presentation/settings/agent-connection-section';
import { CategoriesSection } from '../../presentation/settings/categories-section';
import { PasskeysSection } from '../../presentation/settings/passkeys-section';
import { PersonalKeysSection } from '../../presentation/settings/personal-keys-section';
import { ResetDataSection } from '../../presentation/settings/reset-data-section';
import { getAccountPage } from '../../presentation/settings/settings.functions';
import { createSettingsViewModel } from '../../presentation/settings/settings.view-model';

type SettingsTab = 'categories' | 'profile' | 'security';

function parseSettingsTab(value: unknown): SettingsTab | undefined {
  return value === 'categories' || value === 'profile' || value === 'security' ? value : undefined;
}

export const Route = createFileRoute('/_app/settings')({
  staticData: { title: 'Settings' },
  validateSearch: (search: { tab?: unknown }) => ({
    tab: parseSettingsTab(search.tab),
  }),
  head: () => ({ meta: [{ title: 'Settings · Finn' }] }),
  loader: () => getAccountPage(),
  component: Settings,
});

const startDayGroups = [
  {
    label: 'Day of the month',
    items: Array.from({ length: 31 }, (_, index) => {
      const day = String(index + 1);
      return { value: day, label: day };
    }),
  },
];

function Settings() {
  const data = Route.useLoaderData();
  const context = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const settings = () => data().settings;
  const activeTab = (): SettingsTab => search().tab ?? 'profile';
  const vm = createSettingsViewModel();
  const sessionVm = createHomeViewModel();
  const [confirmSignOutOpen, setConfirmSignOutOpen] = createSignal(false);
  const [thresholdError, setThresholdError] = createSignal('');

  return (
    <div class="flex flex-col gap-6">
      <Tabs
        value={activeTab()}
        onValueChange={(value) => {
          const next = parseSettingsTab(value);
          if (next && next !== activeTab()) {
            void navigate({ search: { tab: next }, replace: true });
          }
        }}
      >
        <TabsList aria-label="Settings sections" class="overflow-x-auto">
          <TabsTab value="profile">Profile</TabsTab>
          <TabsTab value="categories">Categories</TabsTab>
          <TabsTab value="security">Security</TabsTab>
        </TabsList>

        <TabsPanel value="profile" class="pt-5">
          <div class="flex flex-col gap-5">
            <FormMessage error={vm.error() || sessionVm.error()} />

            <div class="finn-split max-lg:gap-5">
              <div class="flex min-w-0 flex-col gap-5">
                <section
                  class="finn-card flex flex-col gap-4 p-4 sm:p-5"
                  aria-labelledby="account-heading"
                >
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <h2 id="account-heading" class="text-base font-semibold">
                      Profile
                    </h2>
                    <Button
                      class="h-8 rounded-full px-3 text-xs font-medium"
                      disabled={sessionVm.pending()}
                      onClick={() => setConfirmSignOutOpen(true)}
                    >
                      <LogOutIcon class="size-3.5" />
                      Sign out
                    </Button>
                  </div>
                  <dl class="grid max-w-md grid-cols-[auto_1fr] gap-x-8 gap-y-2.5 text-sm">
                    <dt class="text-(--ui-muted-foreground)">Name</dt>
                    <dd class="min-w-0 font-medium wrap-anywhere">{context().user.name}</dd>
                    <dt class="text-(--ui-muted-foreground)">Email</dt>
                    <dd class="min-w-0 font-medium wrap-anywhere">{context().user.email}</dd>
                  </dl>
                </section>

                <Link
                  to="/budgets"
                  search={{}}
                  class="finn-card flex items-center justify-between gap-4 px-4 py-3.5 text-(--ui-foreground) no-underline transition-[transform,border-color,background-color] duration-150 ease-(--ease-out) hover:border-(--ui-input) hover:bg-(--ui-background)/60 active:scale-[0.985] motion-reduce:transition-colors motion-reduce:active:scale-100 sm:px-5"
                >
                  <span class="text-sm font-semibold">Budgets</span>
                  <ChevronRightIcon class="size-4 shrink-0 text-(--ui-muted-foreground)" />
                </Link>
              </div>

              <section
                class="finn-split-main finn-card flex min-w-0 flex-col gap-5 p-4 sm:p-5"
                aria-labelledby="preferences-heading"
              >
                <h2 id="preferences-heading" class="text-base font-semibold">
                  Preferences
                </h2>
                <div class="grid gap-5 sm:grid-cols-2">
                  <Field>
                    <FieldLabel>Default currency</FieldLabel>
                    <Select
                      value={settings().currency}
                      disabled={vm.pending()}
                      onValueChange={(currency) => {
                        if (currency && currency !== settings().currency) {
                          void vm.changeCurrency(currency);
                        }
                      }}
                    >
                      <SelectTrigger class="w-full">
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
                      label="Period start day"
                      help="A Period runs from this day to the day before it next month, named after the month it ends in. A day past a short month's end falls on its last day."
                    />
                    <TemplateCombobox
                      triggerLabel="Show days"
                      placeholder="Search days..."
                      emptyTitle="No matching day."
                      columnsClass="grid-cols-5 sm:grid-cols-7"
                      groups={startDayGroups}
                      value={String(settings().periodStartDay)}
                      disabled={vm.pending()}
                      onValueChange={(day) => {
                        if (day && Number(day) !== settings().periodStartDay) {
                          void vm.changeStartDay(Number(day));
                        }
                      }}
                    />
                  </Field>
                </div>

                <form
                  id="warning-threshold"
                  class="flex flex-col gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const value = Number(
                      new FormData(event.currentTarget).get('budgetWarningThreshold'),
                    );
                    if (Number.isInteger(value) && value >= 1 && value <= 100) {
                      setThresholdError('');
                      void vm.changeBudgetWarningThreshold(value);
                    } else {
                      setThresholdError('Enter a whole number between 1 and 100.');
                    }
                  }}
                >
                  <div class="flex w-full max-w-xs items-end gap-2">
                    <Field class="min-w-0 flex-1">
                      <FieldLabelWithHelp
                        label="Budget warning threshold"
                        help="Budgets switch to Near limit once spending reaches this percentage of the limit (1 to 100)."
                      />
                      <Show when={settings().budgetWarningThreshold} keyed>
                        {(threshold) => (
                          <NumberInput
                            name="budgetWarningThreshold"
                            min={1}
                            max={100}
                            step={1}
                            defaultValue={threshold}
                          >
                            <NumberInputGroup class="w-full">
                              <NumberInputControl
                                aria-label="Budget warning threshold percent"
                                class="w-full"
                              />
                            </NumberInputGroup>
                          </NumberInput>
                        )}
                      </Show>
                    </Field>
                    <Button
                      type="submit"
                      data-variant="solid"
                      class="h-9 rounded-full px-4"
                      disabled={vm.pending()}
                    >
                      Save
                    </Button>
                  </div>
                  <Show when={thresholdError()}>
                    <p role="alert" class="text-xs text-(--finn-danger)">
                      {thresholdError()}
                    </p>
                  </Show>
                </form>
              </section>

              <div class="flex min-w-0 flex-col gap-5">
                <section
                  class="finn-card flex flex-col gap-2 p-4 sm:p-5"
                  aria-labelledby="rate-heading"
                >
                  <div class="flex items-center gap-1.5">
                    <h2 id="rate-heading" class="text-base font-semibold">
                      Exchange rate
                    </h2>
                    <HelpTooltip label="About exchange rate">
                      Published by Frankfurter and refreshed once a day.
                    </HelpTooltip>
                  </div>
                  <Show
                    when={settings().exchangeRate}
                    fallback={
                      <p class="text-sm text-(--ui-muted-foreground)">No IDR/USD rate yet.</p>
                    }
                  >
                    {(rate) => (
                      <p class="money text-lg">
                        US$1 = {formatMoney(Math.round(rate().idrPerUsd), 'IDR')}
                        <span class="ms-2 font-sans text-xs font-normal text-(--ui-muted-foreground)">
                          Updated{' '}
                          {new Date(`${rate().date}T00:00:00Z`).toLocaleDateString('en-GB', {
                            dateStyle: 'medium',
                            timeZone: 'UTC',
                          })}
                        </span>
                      </p>
                    )}
                  </Show>
                </section>

                <ResetDataSection />
              </div>
            </div>
          </div>
        </TabsPanel>

        <TabsPanel value="categories" class="pt-5">
          <CategoriesSection categories={data().categories} />
        </TabsPanel>

        <TabsPanel value="security" class="pt-5">
          <div class="finn-split max-lg:gap-5">
            <div class="finn-card min-w-0 p-4 sm:p-5">
              <PasskeysSection passkeys={data().passkeys} />
            </div>
            <div class="finn-split-main flex min-w-0 flex-col gap-5">
              <div class="finn-card min-w-0 p-4 sm:p-5">
                <PersonalKeysSection keys={data().keys} />
              </div>
              <div class="finn-card min-w-0 p-4 sm:p-5">
                <AgentConnectionSection mcpUrl={settings().mcpUrl} />
              </div>
            </div>
          </div>
        </TabsPanel>
      </Tabs>

      <AlertDialog
        open={confirmSignOutOpen()}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmSignOutOpen(false);
          }
        }}
      >
        <AlertDialogBackdrop />
        <AlertDialogContent>
          <div class="flex flex-col gap-4">
            <AlertDialogTitle>Sign out of Finn?</AlertDialogTitle>
            <AlertDialogDescription>
              You will need to verify your email or use a passkey to sign back in.
            </AlertDialogDescription>
            <div class="flex justify-end gap-2">
              <AlertDialogClose class="h-9 rounded-full px-4">Cancel</AlertDialogClose>
              <Button
                data-variant="solid"
                class="h-9 rounded-full px-4"
                disabled={sessionVm.pending()}
                onClick={() => void sessionVm.signOut()}
              >
                {sessionVm.pending() ? 'Signing out...' : 'Sign out'}
              </Button>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
