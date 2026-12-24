import { createServerFn } from '@tanstack/solid-start';
import { Effect, Schema } from 'effect';

import { budgetPeriodView, removeBudget, setBudget } from '../../application/budget/manage-budgets';
import { listCategories } from '../../application/category/manage-categories';
import { getUserSettings } from '../../application/user-settings/manage-user-settings';
import { BudgetName, PeriodKey } from '../../domain/budget/budget';
import { CategoryId } from '../../domain/category/category';
import { Currency, MinorUnits } from '../../domain/money/money';
import { todayIn } from '../../domain/period/period';
import { requireUserId } from '../server/current-user';
import { runQuery, runUseCase } from '../server/run-use-case';

const timeZone = 'Asia/Jakarta';

const PeriodInput = Schema.Struct({
  period: Schema.optional(PeriodKey),
});

const SaveBudgetInput = Schema.Struct({
  name: BudgetName,
  categoryId: Schema.NullOr(CategoryId),
  amount: MinorUnits,
  currency: Currency,
  effectiveFrom: Schema.optional(PeriodKey),
});

const RemoveBudgetInput = Schema.Struct({
  categoryId: Schema.NullOr(CategoryId),
  effectiveFrom: Schema.optional(PeriodKey),
});

export const getBudgetsPage = createServerFn({ method: 'GET' })
  .validator((input: typeof PeriodInput.Encoded) => Schema.decodeUnknownSync(PeriodInput)(input))
  .handler(async ({ data }) => {
    const userId = await requireUserId('read');
    const today = todayIn(timeZone);
    const page = await runQuery(
      Effect.all(
        {
          view: budgetPeriodView(userId, data.period, today),
          categories: listCategories(userId),
          settings: getUserSettings(userId),
        },
        { concurrency: 'unbounded' },
      ),
    );
    return {
      view: page.view,
      categories: page.categories,
      periodStartDay: page.settings.periodStartDay,
      today,
    };
  });

export const saveBudget = createServerFn({ method: 'POST' })
  .validator((input: typeof SaveBudgetInput.Encoded) =>
    Schema.decodeUnknownSync(SaveBudgetInput)(input),
  )
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(setBudget(userId, data, todayIn(timeZone)).pipe(Effect.as(undefined)));
  });

export const deleteBudget = createServerFn({ method: 'POST' })
  .validator((input: typeof RemoveBudgetInput.Encoded) =>
    Schema.decodeUnknownSync(RemoveBudgetInput)(input),
  )
  .handler(async ({ data }) => {
    const userId = await requireUserId();
    return runUseCase(removeBudget(userId, data, todayIn(timeZone)).pipe(Effect.as(undefined)));
  });
