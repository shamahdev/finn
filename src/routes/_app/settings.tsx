import { createFileRoute } from '@tanstack/solid-router';
import { Field, FieldDescription, FieldLabel } from '@ui-sdk/solid/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/solid/select';
import { For } from 'solid-js';

import { currencies } from '../../domain/money/amounts';
import { FormMessage } from '../../presentation/components/form-message';
import { getSettings } from '../../presentation/settings/settings.functions';
import { createSettingsViewModel } from '../../presentation/settings/settings.view-model';

export const Route = createFileRoute('/_app/settings')({
  head: () => ({ meta: [{ title: 'Settings · Finn' }] }),
  loader: () => getSettings(),
  component: Settings,
});

function Settings() {
  const settings = Route.useLoaderData();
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
      <FormMessage error={vm.error()} notice={vm.notice()} />
    </div>
  );
}
