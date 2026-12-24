import { Effect } from 'effect';

import { resetUserData } from '../../application/user/reset-user-data';
import { UserDataRepository } from '../../application/user/user-data-repository';
import type { UserId } from '../../domain/user/user';

// MCP is stateless (ADR 0003), so the phrase carries the record count: a caller
// must preview first, and a phrase goes stale once the count changes.
export const resetMcpData = Effect.fn('resetMcpData')(function* (
  userId: UserId,
  confirmation: string | undefined,
) {
  const userData = yield* UserDataRepository;
  const willDelete = yield* userData.counts(userId);
  const total = Object.values(willDelete).reduce((sum, count) => sum + count, 0);
  const phrase = `RESET ${total} RECORDS`;

  if (confirmation?.trim() !== phrase) {
    return {
      status: 'confirmation_required' as const,
      message:
        'Nothing was deleted. Show the User what will be deleted and that it cannot be undone. Only if they agree, call reset_data again with this confirmation.',
      willDelete,
      alsoResets: 'Preferences return to their defaults and hidden System categories reappear.',
      confirmation: phrase,
    };
  }

  yield* resetUserData(userId);
  return { status: 'reset' as const, deleted: willDelete };
});
