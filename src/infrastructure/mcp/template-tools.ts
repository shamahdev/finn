import { Effect } from 'effect';

import { findOwnedAccount } from '../../application/account/manage-accounts';
import { AccountId } from '../../domain/account/account';
import { CategoryId } from '../../domain/category/category';
import { toMinorUnits } from '../../domain/money/amounts';
import type { UserId } from '../../domain/user/user';

// Reads a Template from tool input, whose amount is in the Account's major units.
export const templateInputOf = Effect.fn('templateInputOf')(function* (
  userId: UserId,
  input: {
    readonly name: string;
    readonly kind: 'expense' | 'income';
    readonly accountId: string;
    readonly categoryId: string;
    readonly amount: number;
    readonly note: string;
  },
) {
  const account = yield* findOwnedAccount(userId, AccountId.make(input.accountId));
  return {
    name: input.name,
    kind: input.kind,
    accountId: account.id,
    categoryId: CategoryId.make(input.categoryId),
    amount: toMinorUnits(input.amount, account.currency),
    note: input.note,
  };
});
