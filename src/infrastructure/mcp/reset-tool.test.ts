import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';

import { addAccount } from '../../application/account/manage-accounts';
import { addCategory } from '../../application/category/manage-categories';
import { setUpNewUser } from '../../application/user/set-up-new-user';
import { UserId } from '../../domain/user/user';
import { makeInMemoryRepositories } from '../repositories/in-memory';
import { resetMcpData } from './reset-tool';

const userId = UserId.make('user-1');
const gopay = { look: { preset: 'gopay' }, currency: 'IDR', startingBalance: 0 } as const;

describe('MCP reset tool', () => {
  it.effect('deletes nothing until it gets the phrase from its preview', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);
      yield* addAccount(userId, gopay);
      yield* addCategory(userId, { name: 'Pets', kind: 'expense' });

      for (const guess of [undefined, '', 'RESET', 'yes']) {
        expect(yield* resetMcpData(userId, guess)).toMatchObject({
          status: 'confirmation_required',
          willDelete: { accounts: 2, customCategories: 2, transactions: 0 },
          confirmation: 'RESET 4 RECORDS',
        });
      }
      expect(repositories.accounts).toHaveLength(2);

      expect(yield* resetMcpData(userId, 'RESET 4 RECORDS')).toMatchObject({ status: 'reset' });
      expect(repositories.accounts.map((a) => a.name)).toEqual(['Cash']);
    }).pipe(Effect.provide(repositories.layer));
  });

  it.effect('asks again when records were added after the preview', () => {
    const repositories = makeInMemoryRepositories();
    return Effect.gen(function* () {
      yield* setUpNewUser(userId);
      const preview = yield* resetMcpData(userId, undefined);
      yield* addAccount(userId, gopay);

      const result = yield* resetMcpData(userId, preview.confirmation);

      expect(result.status).toBe('confirmation_required');
      expect(repositories.accounts).toHaveLength(2);
    }).pipe(Effect.provide(repositories.layer));
  });
});
