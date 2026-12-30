import { createServerFn } from '@tanstack/solid-start';
import { Effect, Option } from 'effect';

import { listAccounts } from '../../application/account/manage-accounts';
import { listCategories } from '../../application/category/manage-categories';
import { latestExchangeRate } from '../../application/exchange-rate/exchange-rates';
import { listTemplates } from '../../application/template/manage-templates';
import { recentCategories } from '../../application/transaction/manage-transactions';
import { getUserSettings } from '../../application/user-settings/manage-user-settings';
import { todayIn } from '../../domain/period/period';
import { requireUserId } from '../server/current-user';
import { runQuery } from '../server/run-use-case';

const timeZone = 'Asia/Jakarta';

export const getActionSheetContext = createServerFn({ method: 'GET' }).handler(async () => {
  const userId = await requireUserId('read');
  const today = todayIn(timeZone);
  const data = await runQuery(
    Effect.all(
      {
        accounts: listAccounts(userId),
        categories: listCategories(userId),
        recentCategories: recentCategories(userId, today),
        templates: listTemplates(userId),
        settings: getUserSettings(userId),
        rate: latestExchangeRate(),
      },
      { concurrency: 'unbounded' },
    ),
  );
  return {
    accounts: data.accounts,
    categories: data.categories,
    recentCategories: data.recentCategories,
    templates: data.templates,
    defaultCurrency: data.settings.currency,
    rate: Option.getOrNull(data.rate),
    today,
  };
});

export type ActionSheetContextData = Awaited<ReturnType<typeof getActionSheetContext>>;
