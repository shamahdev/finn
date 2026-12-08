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
  const activeTab = (): SettingsTab => search().tab ?? 'categories';
  const vm = createSettingsViewModel();

  return (
    <div class="flex flex-col gap-6">
      <h1 class="text-2xl font-semibold">Settings</h1>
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
          <TabsTab value="categories">Categories</TabsTab>
          <TabsTab value="profile">Profile</TabsTab>
          <TabsTab value="security">Security</TabsTab>
        </TabsList>
        <TabsPanel value="categories" class="pt-6">
          <CategoriesSection categories={data().categories} />
        </TabsPanel>
        <TabsPanel value="profile" class="pt-6">
          <div class="flex flex-col gap-6">
            <section class="flex flex-col gap-3" aria-labelledby="account-heading">
              <h2 id="account-heading" class="text-lg font-semibold">
                Account
              </h2>
              <dl class="grid max-w-md grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                <dt class="text-(--ui-muted-foreground)">Name</dt>
                <dd class="min-w-0 break-words">{context().user.name}</dd>
                <dt class="text-(--ui-muted-foreground)">Email</dt>
                <dd class="min-w-0 break-all">{context().user.email}</dd>
              </dl>
            </section>
            <Field class="w-full max-w-xs">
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
            <Field class="w-full max-w-xs">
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
                  <For each={startDays}>{(day) => <SelectItem value={day}>{day}</SelectItem>}</For>
                </SelectContent>
              </Select>
            </Field>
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
              <Button type="submit" disabled={vm.pending()}>
                Save
              </Button>
            </form>
            <FormMessage error={vm.error()} notice={vm.notice()} />
            <section class="flex flex-col gap-1" aria-labelledby="rate-heading">
              <div class="flex items-center gap-1.5">
                <h2 id="rate-heading" class="text-lg font-semibold">
                  Exchange rate
                </h2>
                <HelpTooltip label="About exchange rate">
                  Published by Frankfurter and refreshed once a day.
                </HelpTooltip>
              </div>
              <Show when={settings().exchangeRate} fallback={<p>No IDR/USD rate yet.</p>}>
                {(rate) => (
                  <p class="tabular-nums">
                    US$1 = {formatMoney(Math.round(rate().idrPerUsd), 'IDR')} (
                    {new Date(`${rate().date}T00:00:00Z`).toLocaleDateString('en-GB', {
                      dateStyle: 'medium',
                      timeZone: 'UTC',
                    })}
                    )
                  </p>
                )}
              </Show>
            </section>
          </div>
        </TabsPanel>
        <TabsPanel value="security" class="pt-6">
          <div class="flex flex-col gap-6">
            <PasskeysSection passkeys={data().passkeys} />
            <PersonalKeysSection keys={data().keys} />
            <AgentConnectionSection mcpUrl={settings().mcpUrl} />
          </div>
        </TabsPanel>
      </Tabs>
    </div>
  );
}
