import { createServerFn } from '@tanstack/solid-start';
import { Schema } from 'effect';

import { homeView } from '../../application/home/home-view';
import { todayIn } from '../../domain/period/period';
import { requireUserId } from '../server/current-user';
import { runQuery } from '../server/run-use-case';

const MonthInput = Schema.Struct({
  month: Schema.optional(Schema.String.check(Schema.isPattern(/^\d{4}-(0[1-9]|1[0-2])$/))),
});

export const getHome = createServerFn({ method: 'GET' })
  .validator((input: { month?: string } | undefined) =>
    Schema.decodeUnknownSync(MonthInput)(input ?? {}),
  )
  .handler(async ({ data }) => {
    const userId = await requireUserId('read');
    const today = todayIn('Asia/Jakarta');
    return {
      ...(await runQuery(homeView(userId, today, data.month))),
      today,
    };
  });
