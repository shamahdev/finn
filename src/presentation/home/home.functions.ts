import { createServerFn } from '@tanstack/solid-start';

import { homeView } from '../../application/home/home-view';
import { todayIn } from '../../domain/period/period';
import { requireUserId } from '../server/current-user';
import { runQuery } from '../server/run-use-case';

export const getHome = createServerFn({ method: 'GET' }).handler(async () => {
  const userId = await requireUserId('read');
  const today = todayIn('Asia/Jakarta');
  return {
    ...(await runQuery(homeView(userId, today))),
    today,
  };
});
