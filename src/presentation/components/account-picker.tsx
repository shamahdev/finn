import { createMemo } from 'solid-js';

import type { AccountIcon } from '../../domain/account/account-presets';
import { AccountBadge } from './account-badge';
import { WalletCardsIcon } from './icons';
import { importMarkLabel } from './import-mark';
import { TemplateCombobox } from './template-combobox';
import type { TemplateGroup, TemplateOption } from './template-combobox';

type PickerAccount = {
  readonly id: string;
  readonly name: string;
  readonly currency: string;
  readonly preset: string | null;
  readonly icon: AccountIcon;
  readonly color: string;
  readonly label?: string | null;
};

// A searchable grid of Accounts. `allOption` adds a first choice that stands
// for every Account.
export function AccountPicker(props: {
  accounts: ReadonlyArray<PickerAccount>;
  name?: string;
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  required?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  allOption?: { readonly value: string; readonly label: string };
}) {
  const groups = createMemo((): ReadonlyArray<TemplateGroup> => {
    const items = props.accounts.map((account): TemplateOption => ({
      value: account.id,
      label: `${account.name} (${account.currency})`,
      detail: account.label ?? undefined,
      boltLabel: importMarkLabel(account),
      keywords: account.label ? [account.label] : undefined,
      renderIcon: () => (
        <AccountBadge preset={account.preset} icon={account.icon} color={account.color} />
      ),
      renderSmallIcon: () => (
        <AccountBadge size="sm" preset={account.preset} icon={account.icon} color={account.color} />
      ),
    }));
    const all = props.allOption;
    return [
      {
        label: 'Accounts',
        items: all
          ? [
              {
                ...all,
                renderIcon: () => <WalletCardsIcon class="size-9 p-2" />,
                renderSmallIcon: () => <WalletCardsIcon class="size-4" />,
              },
              ...items,
            ]
          : items,
      },
    ];
  });

  return (
    <TemplateCombobox
      groups={groups()}
      name={props.name}
      value={props.value}
      defaultValue={props.defaultValue}
      onValueChange={props.onValueChange}
      required={props.required}
      placeholder={props.placeholder ?? 'Search accounts...'}
      ariaLabel={props.ariaLabel}
      triggerLabel="Show accounts"
      emptyTitle="No matching account."
    />
  );
}
