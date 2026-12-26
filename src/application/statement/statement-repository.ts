import { Context } from 'effect';
import type { Effect } from 'effect';

import type { AccountId } from '../../domain/account/account';
import type { NewTransaction, TransactionId } from '../../domain/transaction/transaction';

export class StatementRepository extends Context.Service<
  StatementRepository,
  {
    // The Statement rows already imported to the Account, by key. A row leaves
    // when its Transaction is deleted.
    readonly importedRows: (
      accountId: AccountId,
    ) => Effect.Effect<ReadonlyMap<string, TransactionId>>;
    // All or nothing. `linked` rows match a Transaction that Finn already has.
    readonly save: (input: {
      readonly accountId: AccountId;
      readonly added: ReadonlyArray<{
        readonly key: string;
        readonly transaction: NewTransaction;
      }>;
      readonly linked: ReadonlyArray<{
        readonly key: string;
        readonly transactionId: TransactionId;
      }>;
      readonly startingBalance: number;
    }) => Effect.Effect<void>;
  }
>()('StatementRepository') {}
