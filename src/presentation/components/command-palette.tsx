import { useNavigate } from '@tanstack/solid-router';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandItemIcon,
  CommandList,
  CommandSeparator,
} from '@ui-sdk/solid/command';
import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from '@ui-sdk/solid/dialog';
import { For, createEffect } from 'solid-js';
import type { Accessor, Component } from 'solid-js';

import {
  ArrowLeftRightIcon,
  BanknoteIcon,
  CalendarIcon,
  HomeIcon,
  PlusIcon,
  ReceiptTextIcon,
  RepeatIcon,
  SearchIcon,
  SettingsIcon,
  TargetIcon,
  WalletCardsIcon,
} from './icons';

type CommandEntry = {
  value: string;
  label: string;
  keywords: ReadonlyArray<string>;
  keys?: ReadonlyArray<string>;
  icon: Component<{ class?: string }>;
  run: (navigate: ReturnType<typeof useNavigate>) => Promise<void> | void;
};

const quickActions: ReadonlyArray<CommandEntry> = [
  {
    value: 'new-expense',
    label: 'Record expense',
    keywords: ['create', 'add', 'transaction', 'spend', 'expense'],
    keys: ['C'],
    icon: PlusIcon,
    run: (navigate) => navigate({ to: '/transactions', search: { new: 'expense' } }),
  },
  {
    value: 'new-income',
    label: 'Record income',
    keywords: ['create', 'add', 'transaction', 'earn', 'income'],
    icon: PlusIcon,
    run: (navigate) => navigate({ to: '/transactions', search: { new: 'income' } }),
  },
  {
    value: 'new-transfer',
    label: 'Record transfer',
    keywords: ['create', 'add', 'move', 'transfer'],
    icon: ArrowLeftRightIcon,
    run: (navigate) => navigate({ to: '/transactions', search: { new: 'transfer' } }),
  },
  {
    value: 'new-account',
    label: 'Add account',
    keywords: ['create', 'bank', 'wallet', 'cash', 'account'],
    icon: WalletCardsIcon,
    run: (navigate) => navigate({ to: '/accounts', search: { new: '1' } }),
  },
  {
    value: 'new-subscription',
    label: 'Add subscription',
    keywords: ['create', 'recurring', 'bill', 'subscription'],
    icon: RepeatIcon,
    run: (navigate) => navigate({ to: '/subscriptions', search: { new: '1' } }),
  },
  {
    value: 'new-salary',
    label: 'Add salary',
    keywords: ['create', 'payday', 'income', 'salary'],
    icon: BanknoteIcon,
    run: (navigate) => navigate({ to: '/salaries', search: { new: '1' } }),
  },
  {
    value: 'new-debt',
    label: 'Add debt',
    keywords: ['create', 'loan', 'installment', 'paylater', 'debt'],
    icon: ReceiptTextIcon,
    run: (navigate) => navigate({ to: '/debts', search: { new: '1' } }),
  },
];

const navActions: ReadonlyArray<CommandEntry> = [
  {
    value: 'go-dashboard',
    label: 'Dashboard',
    keywords: ['home', 'overview', 'summary'],
    keys: ['G', 'D'],
    icon: HomeIcon,
    run: (navigate) => navigate({ to: '/' }),
  },
  {
    value: 'go-transactions',
    label: 'Transactions',
    keywords: ['expenses', 'income', 'transfers', 'ledger'],
    keys: ['G', 'T'],
    icon: ArrowLeftRightIcon,
    run: (navigate) => navigate({ to: '/transactions', search: {} }),
  },
  {
    value: 'go-budgets',
    label: 'Budgets',
    keywords: ['limits', 'spending', 'categories'],
    keys: ['G', 'B'],
    icon: TargetIcon,
    run: (navigate) => navigate({ to: '/budgets', search: {} }),
  },
  {
    value: 'go-accounts',
    label: 'Accounts',
    keywords: ['banks', 'wallets', 'balances'],
    keys: ['G', 'A'],
    icon: WalletCardsIcon,
    run: (navigate) => navigate({ to: '/accounts', search: {} }),
  },
  {
    value: 'go-bills',
    label: 'Bills',
    keywords: ['calendar', 'due', 'upcoming', 'subscriptions', 'installments'],
    keys: ['G', 'L'],
    icon: CalendarIcon,
    run: (navigate) => navigate({ to: '/bills', search: {} }),
  },
  {
    value: 'go-subscriptions',
    label: 'Subscriptions',
    keywords: ['bills', 'recurring'],
    keys: ['G', 'U'],
    icon: RepeatIcon,
    run: (navigate) => navigate({ to: '/subscriptions', search: {} }),
  },
  {
    value: 'go-salaries',
    label: 'Salaries',
    keywords: ['paydays', 'payroll'],
    keys: ['G', 'S'],
    icon: BanknoteIcon,
    run: (navigate) => navigate({ to: '/salaries', search: {} }),
  },
  {
    value: 'go-debts',
    label: 'Debts',
    keywords: ['loans', 'installments'],
    keys: ['G', 'E'],
    icon: ReceiptTextIcon,
    run: (navigate) => navigate({ to: '/debts', search: {} }),
  },
  {
    value: 'go-settings',
    label: 'Settings',
    keywords: ['preferences', 'currency', 'passkeys', 'keys', 'mcp'],
    keys: ['G', ','],
    icon: SettingsIcon,
    run: (navigate) => navigate({ to: '/settings', search: { tab: undefined } }),
  },
];

const allCommands = [...quickActions, ...navActions];
const commandByValue = new Map(allCommands.map((entry) => [entry.value, entry]));

const goShortcuts = new Map([
  ['d', 'go-dashboard'],
  ['t', 'go-transactions'],
  ['b', 'go-budgets'],
  ['a', 'go-accounts'],
  ['u', 'go-subscriptions'],
  ['s', 'go-salaries'],
  ['e', 'go-debts'],
  [',', 'go-settings'],
]);

const isEditableTarget = (target: EventTarget | null) => {
  if (typeof target !== 'object' || target === null) {
    return false;
  }
  const tag = 'tagName' in target && typeof target.tagName === 'string' ? target.tagName : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return 'isContentEditable' in target && target.isContentEditable === true;
};

function ShortcutKeys(props: { keys?: ReadonlyArray<string> }) {
  return (
    <span class="ms-auto flex items-center gap-1" aria-hidden="true">
      <For each={props.keys ?? []}>
        {(key) => (
          <kbd class="inline-flex min-w-5 items-center justify-center rounded border border-(--ui-border) bg-(--ui-background) px-1 py-0.5 font-sans text-[11px] font-medium text-(--ui-muted-foreground)">
            {key}
          </kbd>
        )}
      </For>
    </span>
  );
}

export function CommandPalette(props: {
  open: Accessor<boolean>;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();

  createEffect(
    () => undefined,
    () => {
      let awaitingGo = false;
      let goTimer: ReturnType<typeof setTimeout> | undefined;

      const resetGo = () => {
        awaitingGo = false;
        if (goTimer) {
          clearTimeout(goTimer);
          goTimer = undefined;
        }
      };

      const onKeyDown = (event: KeyboardEvent) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
          event.preventDefault();
          resetGo();
          props.onOpenChange(!props.open());
          return;
        }

        if (
          props.open() ||
          event.metaKey ||
          event.ctrlKey ||
          event.altKey ||
          isEditableTarget(event.target)
        ) {
          return;
        }

        const key = event.key.toLowerCase();
        if (awaitingGo) {
          resetGo();
          const targetId = goShortcuts.get(key);
          const entry = targetId ? commandByValue.get(targetId) : undefined;
          if (entry) {
            event.preventDefault();
            void entry.run(navigate);
          }
          return;
        }

        if (key === 'g') {
          awaitingGo = true;
          goTimer = setTimeout(resetGo, 900);
          return;
        }

        if (key === 'c') {
          event.preventDefault();
          void navigate({ to: '/transactions', search: { new: 'expense' } });
        }
      };

      window.addEventListener('keydown', onKeyDown);
      return () => {
        resetGo();
        window.removeEventListener('keydown', onKeyDown);
      };
    },
  );

  const handleAction = (value: string) => {
    const entry = commandByValue.get(value);
    if (!entry) {
      return;
    }
    props.onOpenChange(false);
    void entry.run(navigate);
  };

  return (
    <Dialog open={props.open()} onOpenChange={props.onOpenChange}>
      <DialogBackdrop />
      <DialogContent class="w-full max-w-lg overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-surface) p-0 shadow-lg">
        <DialogTitle class="sr-only">Command menu</DialogTitle>
        <Command onAction={handleAction} class="flex flex-col border-0 bg-transparent p-0">
          <div class="flex items-center gap-2.5 border-b border-(--ui-border) px-3.5 py-2.5">
            <SearchIcon class="size-4 shrink-0 text-(--ui-muted-foreground)" />
            <CommandInput
              aria-label="Search commands"
              placeholder="Type a command or jump to..."
              autocapitalize="none"
              autocorrect="off"
              spellcheck={false}
              enterkeyhint="search"
              class="w-full border-0 bg-transparent p-0 text-sm outline-none placeholder:text-(--ui-muted-foreground)"
            />
          </div>
          <CommandEmpty class="px-4 py-8 text-center text-sm text-(--ui-muted-foreground)">
            No matching commands.
          </CommandEmpty>
          <CommandList class="max-h-80 overflow-y-auto overscroll-contain p-1.5">
            <CommandGroup>
              <CommandGroupLabel class="px-2 py-1.5 text-xs font-medium text-(--ui-muted-foreground)">
                Quick actions
              </CommandGroupLabel>
              <For each={quickActions}>
                {(item) => {
                  const Icon = item.icon;
                  return (
                    <CommandItem
                      value={item.value}
                      keywords={[...item.keywords]}
                      class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm data-highlighted:bg-(--ui-muted)"
                    >
                      <CommandItemIcon>
                        <Icon class="size-4 text-(--ui-muted-foreground)" />
                      </CommandItemIcon>
                      <span>{item.label}</span>
                      <ShortcutKeys keys={item.keys} />
                    </CommandItem>
                  );
                }}
              </For>
            </CommandGroup>
            <CommandSeparator class="my-1.5 h-px bg-(--ui-border)" />
            <CommandGroup>
              <CommandGroupLabel class="px-2 py-1.5 text-xs font-medium text-(--ui-muted-foreground)">
                Go to
              </CommandGroupLabel>
              <For each={navActions}>
                {(item) => {
                  const Icon = item.icon;
                  return (
                    <CommandItem
                      value={item.value}
                      keywords={[...item.keywords]}
                      class="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm data-highlighted:bg-(--ui-muted)"
                    >
                      <CommandItemIcon>
                        <Icon class="size-4 text-(--ui-muted-foreground)" />
                      </CommandItemIcon>
                      <span>{item.label}</span>
                      <ShortcutKeys keys={item.keys} />
                    </CommandItem>
                  );
                }}
              </For>
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
