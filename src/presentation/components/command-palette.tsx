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

import { useActionSheets } from '../actions/action-sheets-context';
import type { ActionSheetsApi } from '../actions/action-sheets-context';
import {
  ArrowDownLeftIcon,
  ArrowLeftRightIcon,
  ArrowUpRightIcon,
  BanknoteIcon,
  CalendarIcon,
  ChartBarIcon,
  EyeOffIcon,
  HandCoinsIcon,
  HomeIcon,
  RepeatIcon,
  SearchIcon,
  SettingsIcon,
  TagsIcon,
  TargetIcon,
  WalletCardsIcon,
} from './icons';
import { usePrivacy } from './privacy-context';
import type { PrivacyContextValue } from './privacy-context';

type CommandContext = {
  navigate: ReturnType<typeof useNavigate>;
  actions: ActionSheetsApi;
  privacy: PrivacyContextValue;
};

type CommandEntry = {
  value: string;
  label: string;
  keywords: ReadonlyArray<string>;
  keys?: ReadonlyArray<string>;
  icon: Component<{ class?: string }>;
  run: (ctx: CommandContext) => Promise<void> | void;
};

const quickActions: ReadonlyArray<CommandEntry> = [
  {
    value: 'new-expense',
    label: 'Record expense',
    keywords: ['create', 'add', 'transaction', 'spend', 'expense', 'pay'],
    keys: ['C'],
    icon: ArrowUpRightIcon,
    run: ({ actions }) => actions.openTransaction({ kind: 'expense' }),
  },
  {
    value: 'new-income',
    label: 'Record income',
    keywords: ['create', 'add', 'transaction', 'earn', 'income', 'receive'],
    icon: ArrowDownLeftIcon,
    run: ({ actions }) => actions.openTransaction({ kind: 'income' }),
  },
  {
    value: 'new-transfer',
    label: 'Transfer between accounts',
    keywords: ['create', 'add', 'move', 'transfer', 'convert'],
    icon: ArrowLeftRightIcon,
    run: ({ actions }) => actions.openTransaction({ kind: 'transfer' }),
  },
  {
    value: 'new-account',
    label: 'Add account',
    keywords: ['create', 'bank', 'wallet', 'cash', 'account', 'balance'],
    icon: WalletCardsIcon,
    run: ({ actions }) => actions.openAddAccount(),
  },
  {
    value: 'new-subscription',
    label: 'Add subscription',
    keywords: ['create', 'recurring', 'bill', 'subscription'],
    icon: RepeatIcon,
    run: ({ actions }) => actions.openAddSubscription(),
  },
  {
    value: 'new-salary',
    label: 'Add salary',
    keywords: ['create', 'payday', 'income', 'salary'],
    icon: BanknoteIcon,
    run: ({ actions }) => actions.openAddSalary(),
  },
  {
    value: 'new-debt',
    label: 'Add debt',
    keywords: ['create', 'loan', 'paylater', 'installment', 'debt'],
    icon: HandCoinsIcon,
    run: ({ navigate }) => navigate({ to: '/bills', search: { tab: 'debts', new: '1' } }),
  },
  {
    value: 'toggle-privacy',
    label: 'Hide or show numbers',
    keywords: ['privacy', 'hide', 'mask', 'numbers', 'balances', 'show'],
    icon: EyeOffIcon,
    run: ({ privacy }) => privacy.toggleHideNumbers(),
  },
];

const navActions: ReadonlyArray<CommandEntry> = [
  {
    value: 'go-home',
    label: 'Home',
    keywords: ['home', 'dashboard', 'overview', 'summary', 'accounts', 'balances'],
    keys: ['G', 'H'],
    icon: HomeIcon,
    run: ({ navigate }) => navigate({ to: '/' }),
  },
  {
    value: 'go-transactions',
    label: 'Transactions',
    keywords: ['expenses', 'income', 'transfers', 'activity', 'ledger'],
    keys: ['G', 'T'],
    icon: ArrowLeftRightIcon,
    run: ({ navigate }) => navigate({ to: '/transactions', search: {} }),
  },
  {
    value: 'go-stats',
    label: 'Stats',
    keywords: ['statistics', 'chart', 'trend', 'net worth', 'cashflow', 'spending', 'income'],
    icon: ChartBarIcon,
    run: ({ navigate }) => navigate({ to: '/stats' }),
  },
  {
    value: 'go-budgets',
    label: 'Budgets',
    keywords: ['limits', 'spending', 'categories'],
    keys: ['G', 'B'],
    icon: TargetIcon,
    run: ({ navigate }) => navigate({ to: '/budgets', search: {} }),
  },
  {
    value: 'go-bills',
    label: 'Bills',
    keywords: ['calendar', 'due', 'upcoming', 'subscriptions', 'installments'],
    keys: ['G', 'L'],
    icon: CalendarIcon,
    run: ({ navigate }) => navigate({ to: '/bills', search: {} }),
  },
  {
    value: 'go-subscriptions',
    label: 'Subscriptions',
    keywords: ['bills', 'recurring'],
    keys: ['G', 'U'],
    icon: RepeatIcon,
    run: ({ navigate }) => navigate({ to: '/bills', search: { tab: 'subscriptions' } }),
  },
  {
    value: 'go-debts',
    label: 'Debts',
    keywords: ['loans', 'paylater', 'installments', 'owe', 'lender'],
    icon: HandCoinsIcon,
    run: ({ navigate }) => navigate({ to: '/bills', search: { tab: 'debts' } }),
  },
  {
    value: 'go-salaries',
    label: 'Salaries',
    keywords: ['paydays', 'payroll'],
    keys: ['G', 'S'],
    icon: BanknoteIcon,
    run: ({ navigate }) => navigate({ to: '/bills', search: { tab: 'salaries' } }),
  },
  {
    value: 'go-categories',
    label: 'Categories',
    keywords: ['categories', 'subcategories', 'tags'],
    icon: TagsIcon,
    run: ({ navigate }) => navigate({ to: '/settings', search: { tab: 'categories' } }),
  },
  {
    value: 'go-settings',
    label: 'Settings',
    keywords: ['user', 'profile', 'account', 'preferences', 'currency', 'passkeys', 'keys', 'mcp'],
    keys: ['G', ','],
    icon: SettingsIcon,
    run: ({ navigate }) => navigate({ to: '/settings', search: { tab: undefined } }),
  },
];

const allCommands = [...quickActions, ...navActions];
const commandByValue = new Map(allCommands.map((entry) => [entry.value, entry]));

const goShortcuts = new Map([
  ['h', 'go-home'],
  ['d', 'go-home'],
  ['t', 'go-transactions'],
  ['b', 'go-budgets'],
  ['l', 'go-bills'],
  ['u', 'go-subscriptions'],
  ['s', 'go-salaries'],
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
          <kbd class="inline-flex min-w-5 items-center justify-center rounded-md border border-(--ui-border) bg-(--ui-background) px-1.5 py-0.5 font-sans text-[11px] font-medium text-(--ui-muted-foreground)">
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
  const actions = useActionSheets();
  const privacy = usePrivacy();
  const commandContext: CommandContext = { navigate, actions, privacy };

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
            void entry.run(commandContext);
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
          actions.openTransaction({ kind: 'expense' });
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
    void entry.run(commandContext);
  };

  return (
    <Dialog open={props.open()} onOpenChange={props.onOpenChange}>
      <DialogBackdrop class="animate-none transition-none" />
      <DialogContent class="w-full max-w-lg animate-none overflow-hidden rounded-2xl border border-(--ui-border) bg-(--ui-surface) p-0 shadow-xl transition-none">
        <DialogTitle class="sr-only">Command menu</DialogTitle>
        <Command onAction={handleAction} class="flex flex-col border-0 bg-transparent p-0">
          <div class="flex items-center gap-2.5 border-b border-(--ui-border) px-4 py-3">
            <SearchIcon class="size-4 shrink-0 text-(--ui-muted-foreground)" />
            <CommandInput
              aria-label="Search commands"
              placeholder="Jump to a page or record a transaction..."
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
          <CommandList class="max-h-80 overflow-y-auto overscroll-contain p-2">
            <CommandGroup>
              <CommandGroupLabel class="px-2.5 py-1.5 text-xs font-medium text-(--ui-muted-foreground)">
                Quick actions
              </CommandGroupLabel>
              <For each={quickActions}>
                {(item) => {
                  const Icon = item.icon;
                  return (
                    <CommandItem
                      value={item.value}
                      keywords={[...item.keywords]}
                      class="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm data-highlighted:bg-(--ui-muted)"
                    >
                      <CommandItemIcon>
                        <Icon class="size-4 text-(--ui-foreground)" />
                      </CommandItemIcon>
                      <span class="font-medium">{item.label}</span>
                      <ShortcutKeys keys={item.keys} />
                    </CommandItem>
                  );
                }}
              </For>
            </CommandGroup>
            <CommandSeparator class="my-2 h-px bg-(--ui-border)" />
            <CommandGroup>
              <CommandGroupLabel class="px-2.5 py-1.5 text-xs font-medium text-(--ui-muted-foreground)">
                Pages
              </CommandGroupLabel>
              <For each={navActions}>
                {(item) => {
                  const Icon = item.icon;
                  return (
                    <CommandItem
                      value={item.value}
                      keywords={[...item.keywords]}
                      class="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm data-highlighted:bg-(--ui-muted)"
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
