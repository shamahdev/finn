import { Effect } from 'effect';

import { remainingDebt } from '../../domain/debt/debt';
import { takesPartPayments } from '../../domain/debt/debt-terms';
import type { UserId } from '../../domain/user/user';
import { DebtRepository } from './debt-repository';

// Deleting a part payment leaves a Debt repaid once with two unpaid
// Installments. This joins them on the earlier due date (ADR 0008).
export const mergeUnpaidParts = Effect.fn('mergeUnpaidParts')(function* (userId: UserId) {
  const debts = yield* DebtRepository;
  const split = (yield* debts.listFor(userId)).flatMap((debt) => {
    const unpaid = debt.installments.filter((i) => i.paidBy === null);
    const [first, ...rest] = unpaid;
    return takesPartPayments(debt) && first !== undefined && rest.length > 0
      ? [{ debt, unpaid, first }]
      : [];
  });
  yield* Effect.all(
    split.map(({ debt, unpaid, first }) =>
      debts.update(debt, [
        {
          number: first.number,
          dueDate: unpaid.reduce(
            (earliest, i) => (i.dueDate < earliest ? i.dueDate : earliest),
            first.dueDate,
          ),
          amount: remainingDebt(unpaid),
          paidBy: null,
        },
      ]),
    ),
    { concurrency: 'unbounded' },
  );
});
