import { createFileRoute } from '@tanstack/solid-router';
import { Field, FieldDescription, FieldLabel } from '@ui-sdk/solid/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/solid/select';
import { For, Show } from 'solid-js';

import { currencies, formatMoney } from '../../domain/money/amounts';
import { FormMessage } from '../../presentation/components/form-message';
import { PasskeysSection } from '../../presentation/settings/passkeys-section';
import { getPasskeys } from '../../presentation/settings/passkeys.functions';
import { PersonalKeysSection } from '../../presentation/settings/personal-keys-section';
import { getPersonalKeys } from '../../presentation/settings/personal-keys.functions';
import { getSettings } from '../../presentation/settings/settings.functions';
import { createSettingsViewModel } from '../../presentation/settings/settings.view-model';

export const Route = createFileRoute('/_app/settings')({
  head: () => ({ meta: [{ title: 'Settings · Finn' }] }),
  loader: async () => {
    const [settings, keys, passkeys] = await Promise.all([
      getSettings(),
      getPersonalKeys(),
      getPasskeys(),
    ]);
    return { settings, keys, passkeys };
  },
  component: Settings,
});

const startDays = Array.from({ length: 31 }, (_, index) => String(index + 1));

function Settings() {
  const data = Route.useLoaderData();
  const settings = () => data().settings;
  const vm = createSettingsViewModel();

  return (
    <div class="flex flex-col gap-6">
      <h1 class="text-2xl font-semibold">Settings</h1>
      <Field class="max-w-xs">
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
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <For each={currencies}>
              {(currency) => <SelectItem value={currency}>{currency}</SelectItem>}
            </For>
          </SelectContent>
        </Select>
        <FieldDescription>New Accounts start in this currency.</FieldDescription>
      </Field>
      <Field class="max-w-xs">
        <FieldLabel>Period start day</FieldLabel>
        <Select
          value={String(settings().periodStartDay)}
          disabled={vm.pending()}
          onValueChange={(day) => {
            if (day && Number(day) !== settings().periodStartDay) {
              void vm.changeStartDay(Number(day));
            }
          }}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <For each={startDays}>{(day) => <SelectItem value={day}>{day}</SelectItem>}</For>
          </SelectContent>
        </Select>
        <FieldDescription>
          A Period runs from this day to the day before it next month, and is named after the month
          it ends in. A day past the end of a short month falls on its last day.
        </FieldDescription>
      </Field>
      <FormMessage error={vm.error()} notice={vm.notice()} />
      <section class="flex flex-col gap-1" aria-labelledby="rate-heading">
        <h2 id="rate-heading" class="text-lg font-semibold">
          Exchange rate
        </h2>
        <Show
          when={settings().exchangeRate}
          fallback={<p>Finn has no IDR/USD rate yet. It refreshes once a day.</p>}
        >
          {(rate) => (
            <p>
              US$1 = {formatMoney(Math.round(rate().idrPerUsd), 'IDR')}, published{' '}
              {new Date(`${rate().date}T00:00:00Z`).toLocaleDateString('en-GB', {
                dateStyle: 'medium',
                timeZone: 'UTC',
              })}{' '}
              by Frankfurter. Finn refreshes it once a day.
            </p>
          )}
        </Show>
      </section>
      <PasskeysSection passkeys={data().passkeys} />
      <PersonalKeysSection keys={data().keys} />
    </div>
  );
}
