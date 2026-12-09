import { createFileRoute } from '@tanstack/solid-router';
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
import { For, Show } from 'solid-js';

import { currencies, formatMoney } from '../../domain/money/amounts';
import { getCategories } from '../../presentation/categories/categories.functions';
import { FormMessage } from '../../presentation/components/form-message';
import { FieldLabelWithHelp, HelpTooltip } from '../../presentation/components/help-tooltip';
import { PageHeader } from '../../presentation/components/ui-primitives';
import { AgentConnectionSection } from '../../presentation/settings/agent-connection-section';
import { CategoriesSection } from '../../presentation/settings/categories-section';
import { PasskeysSection } from '../../presentation/settings/passkeys-section';
import { getPasskeys } from '../../presentation/settings/passkeys.functions';
import { PersonalKeysSection } from '../../presentation/settings/personal-keys-section';
import { getPersonalKeys } from '../../presentation/settings/personal-keys.functions';
import { getSettings } from '../../presentation/settings/settings.functions';
import { createSettingsViewModel } from '../../presentation/settings/settings.view-model';

type SettingsTab = 'categories' | 'profile' | 'security';

function parseSettingsTab(value: unknown): SettingsTab | undefined {
  return value === 'categories' || value === 'profile' || value === 'security' ? value : undefined;
}

export const Route = createFileRoute('/_app/settings')({
  validateSearch: (search: { tab?: unknown }) => ({
    tab: parseSettingsTab(search.tab),
  }),
  head: () => ({ meta: [{ title: 'Settings · Finn' }] }),
  loader: async () => {
    const [settings, keys, passkeys, categories] = await Promise.all([
      getSettings(),
      getPersonalKeys(),
      getPasskeys(),
      getCategories(),
    ]);
    return { settings, keys, passkeys, categories };
  },
  component: Settings,
});

const startDays = Array.from({ length: 31 }, (_, index) => String(index + 1));

function Settings() {
  const data = Route.useLoaderData();
  const context = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const settings = () => data().settings;
  const activeTab = (): SettingsTab => search().tab ?? 'profile';
  const vm = createSettingsViewModel();

  return (
    <div class="flex flex-col gap-6">
      <PageHeader
        title="Settings"
        subtitle="Manage your profile, period preferences, categories, and security."
      />
      <Tabs
        value={activeTab()}
        onValueChange={(value) => {
          const next = parseSettingsTab(value);
          if (next && next !== activeTab()) {
            void navigate({ search: { tab: next }, replace: true });
          }
        }}
      >
        <TabsList aria-label="Settings" class="overflow-x-auto">
          <TabsTab value="profile">Profile</TabsTab>
          <TabsTab value="categories">Categories</TabsTab>
          <TabsTab value="security">Security</TabsTab>
        </TabsList>

        <TabsPanel value="profile" class="pt-6">
          <div class="flex flex-col gap-5">
            <FormMessage error={vm.error()} notice={vm.notice()} />

            <section
              class="flex flex-col gap-4 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-5 shadow-2xs"
              aria-labelledby="account-heading"
            >
              <h2 id="account-heading" class="text-base font-semibold">
                Profile
              </h2>
              <dl class="grid max-w-md grid-cols-[auto_1fr] gap-x-8 gap-y-2.5 text-sm">
                <dt class="text-(--ui-muted-foreground)">Name</dt>
                <dd class="min-w-0 font-medium break-words">{context().user.name}</dd>
                <dt class="text-(--ui-muted-foreground)">Email</dt>
                <dd class="min-w-0 font-medium break-all">{context().user.email}</dd>
              </dl>
            </section>

            <section
              class="flex flex-col gap-5 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-5 shadow-2xs"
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
                  <Select
                    value={String(settings().periodStartDay)}
                    disabled={vm.pending()}
                    onValueChange={(day) => {
                      if (day && Number(day) !== settings().periodStartDay) {
                        void vm.changeStartDay(Number(day));
                      }
                    }}
                  >
                    <SelectTrigger class="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <For each={startDays}>
                        {(day) => <SelectItem value={day}>{day}</SelectItem>}
                      </For>
                    </SelectContent>
                  </Select>
                </Field>
              </div>

              <form
                class="flex w-full max-w-xs items-end gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const value = Number(
                    new FormData(event.currentTarget).get('budgetWarningThreshold'),
                  );
                  if (Number.isInteger(value) && value >= 1 && value <= 100) {
                    void vm.changeBudgetWarningThreshold(value);
                  }
                }}
              >
                <Field class="min-w-0 flex-1">
                  <FieldLabelWithHelp
                    label="Budget warning threshold"
                    help="Budgets switch to Near limit once spending reaches this percentage of the limit (1 to 100)."
                  />
                  <NumberInput
                    name="budgetWarningThreshold"
                    min={1}
                    max={100}
                    step={1}
                    defaultValue={settings().budgetWarningThreshold}
                  >
                    <NumberInputGroup class="w-full">
                      <NumberInputControl
                        aria-label="Budget warning threshold percent"
                        class="w-full"
                      />
                    </NumberInputGroup>
                  </NumberInput>
                </Field>
                <Button
                  type="submit"
                  data-variant="accent"
                  class="rounded-full px-4"
                  disabled={vm.pending()}
                >
                  Save
                </Button>
              </form>
            </section>

            <section
              class="flex flex-col gap-2 rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-5 shadow-2xs"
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
                fallback={<p class="text-sm text-(--ui-muted-foreground)">No IDR/USD rate yet.</p>}
              >
                {(rate) => (
                  <p class="font-display text-lg font-bold tabular-nums">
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
          </div>
        </TabsPanel>

        <TabsPanel value="categories" class="pt-6">
          <CategoriesSection categories={data().categories} />
        </TabsPanel>

        <TabsPanel value="security" class="pt-6">
          <div class="flex flex-col gap-5">
            <div class="rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-5 shadow-2xs">
              <PasskeysSection passkeys={data().passkeys} />
            </div>
            <div class="rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-5 shadow-2xs">
              <PersonalKeysSection keys={data().keys} />
            </div>
            <div class="rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-5 shadow-2xs">
              <AgentConnectionSection mcpUrl={settings().mcpUrl} />
            </div>
          </div>
        </TabsPanel>
      </Tabs>
    </div>
  );
}
