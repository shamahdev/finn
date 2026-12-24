// Plain helper with no Effect import, so client code can use it (ADR 0004).

// Groups Accounts at the same bank or e-wallet, in the order each one first
// appears. Custom Accounts have no preset, so each stays on its own.
export const stackAccounts = <T extends { readonly id: string; readonly preset: string | null }>(
  accounts: ReadonlyArray<T>,
): ReadonlyArray<{ readonly key: string; readonly accounts: ReadonlyArray<T> }> => {
  const stacks = new Map<string, Array<T>>();
  for (const account of accounts) {
    const key = account.preset ?? account.id;
    const stack = stacks.get(key);
    if (stack) {
      stack.push(account);
    } else {
      stacks.set(key, [account]);
    }
  }
  return [...stacks].map(([key, stacked]) => ({ key, accounts: stacked }));
};
