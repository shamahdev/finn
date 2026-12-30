import { McpServer } from '@modelcontextprotocol/server';
import type { ToolAnnotations } from '@modelcontextprotocol/server';
import { createMcpHandler } from 'agents/mcp/server';
import { env } from 'cloudflare:workers';
import { Effect } from 'effect';
import type { Effect as EffectType } from 'effect';
import { z } from 'zod';

import { addAccount, listAccounts } from '../../application/account/manage-accounts';
import { budgetPeriodView, removeBudget, setBudget } from '../../application/budget/manage-budgets';
import { addCategory, listCategories } from '../../application/category/manage-categories';
import {
  addDebt,
  debtsView,
  deleteDebt,
  editDebt,
  netWorth,
  payInstallment,
} from '../../application/debt/manage-debts';
import { addSalary, listSalaries, paySalaryEarly } from '../../application/salary/manage-salaries';
import {
  addSubscription,
  listSubscriptions,
} from '../../application/subscription/manage-subscriptions';
import {
  addTemplate,
  deleteTemplate,
  editTemplate,
  listTemplates,
  recordTemplate,
} from '../../application/template/manage-templates';
import { periodView, recordTransaction } from '../../application/transaction/manage-transactions';
import { AccountId, defaultAccountForKind } from '../../domain/account/account';
import {
  accountColors,
  accountIcons,
  accountPresetIds,
  isAccountPresetId,
} from '../../domain/account/account-presets';
import { CategoryId } from '../../domain/category/category';
import { DebtId, DebtNotFound, InstallmentId, InvalidDebt } from '../../domain/debt/debt';
import { lenderPresets } from '../../domain/debt/debt-terms';
import { SalaryNotFound } from '../../domain/salary/salary';
import { currencies, toMinorUnits } from '../../domain/money/amounts';
import { todayIn } from '../../domain/period/period';
import { frequencyUnits } from '../../domain/schedule/recurrence';
import { TemplateId } from '../../domain/template/template';
import { UserId } from '../../domain/user/user';
import type { AppServices } from '../../presentation/server/run-use-case';
import { runUseCase } from '../../presentation/server/run-use-case';
import { createAuth } from '../auth/auth';
import { describeAuthError } from '../auth/auth-errors';
import { resetMcpData } from './reset-tool';
import { templateInputOf } from './template-tools';
import { deleteMcpTransaction, editMcpTransaction } from './transaction-tools';

type Access = 'read' | 'write';

// Who is calling, resolved from the request's Personal key. MCP is stateless
// (ADR 0003), so every request carries its own credentials.
type Caller = {
  clientIp: string;
  identity: { userId: UserId; access: Access } | { error: string };
};
type ToolResult = { content: Array<{ type: 'text'; text: string }>; isError?: boolean };

const repaymentOf = (input: {
  readonly tenor?: number | undefined;
  readonly dueDay?: number | undefined;
  readonly dueDate?: string | undefined;
  readonly minimumPercent?: number | undefined;
}) => {
  const { tenor, dueDay, dueDate, minimumPercent } = input;
  if (dueDate !== undefined && tenor === undefined && dueDay === undefined) {
    return Effect.succeed({
      kind: 'one-time',
      dueDate,
      minimumPercent: minimumPercent ?? null,
    } as const);
  }
  if (
    dueDate === undefined &&
    minimumPercent === undefined &&
    tenor !== undefined &&
    dueDay !== undefined
  ) {
    return Effect.succeed({ kind: 'monthly', tenor, dueDay } as const);
  }
  return Effect.fail(
    new InvalidDebt({
      reason:
        'Pass either tenor and dueDay, or dueDate alone. minimumPercent only goes with dueDate.',
    }),
  );
};

const text = (value: unknown): ToolResult => ({
  content: [
    { type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) },
  ],
});
const failure = (message: string): ToolResult => ({ ...text(message), isError: true });

const today = () => todayIn('Asia/Jakarta');
const auth = () => createAuth({ cookies: false });
const timeZoneNote = 'Dates are YYYY-MM-DD in Asia/Jakarta.';
const amountNote = 'Amounts are in the currency itself: 45000 for Rp45.000, 12.5 for US$12.50.';

const frequency = z.object({
  unit: z.enum(frequencyUnits),
  every: z.number().int().min(1).max(366).default(1),
});

const notSignedIn =
  'Not signed in. Call register, verify_email and login to get a Personal key, then reconnect with it in the x-api-key header.';

const createFinnMcpServer = (caller: Caller) => {
  const server = new McpServer({ name: 'Finn', version: '1.0.0' });

  // Unauthenticated tools share a limit per caller IP.
  const limited = async (tool: string) => {
    const { success } = await env.AUTH_LIMITER.limit({ key: `${caller.clientIp}:${tool}` });
    return !success;
  };

  const authed = <Shape extends z.ZodRawShape>(
    name: string,
    description: string,
    access: Access,
    shape: Shape,
    run: (
      userId: UserId,
      input: z.infer<z.ZodObject<Shape>>,
    ) =>
      | Promise<ToolResult>
      | EffectType.Effect<
          unknown,
          { readonly _tag: string; readonly message: string },
          AppServices
        >,
    annotations?: ToolAnnotations,
  ) => {
    const inputSchema = z.object(shape);
    server.registerTool(name, { description, inputSchema, annotations }, async (input) => {
      const who = caller.identity;
      if ('error' in who) {
        return failure(who.error);
      }
      if (access === 'write' && who.access !== 'write') {
        return failure('This connection uses a read-only Personal key, so it cannot change data.');
      }
      const outcome = run(who.userId, inputSchema.parse(input));
      if (!Effect.isEffect(outcome)) {
        return outcome;
      }
      const result = await runUseCase(outcome);
      return result.ok ? text(result.value ?? 'Done.') : failure(result.message);
    });
  };

  server.registerTool(
    'register',
    {
      description:
        'Create a Finn login with an email and password. Finn emails a 6-digit code; pass it to verify_email.',
      inputSchema: z.object({
        name: z.string().min(1),
        email: z.email(),
        password: z.string().min(8).max(128),
      }),
    },
    async ({ name, email, password }) => {
      if (await limited('register')) {
        return failure('Too many attempts. Wait a minute and try again.');
      }
      try {
        await auth().api.signUpEmail({ body: { name, email, password } });
        return text(`We sent a 6-digit code to ${email}. Call verify_email with it.`);
      } catch (error) {
        return failure(describeAuthError(error)?.message ?? 'Something went wrong. Try again.');
      }
    },
  );

  server.registerTool(
    'verify_email',
    {
      description: 'Verify the email of a new login with the 6-digit code Finn sent.',
      inputSchema: z.object({ email: z.email(), code: z.string().regex(/^\d{6}$/) }),
    },
    async ({ email, code }) => {
      if (await limited('verify_email')) {
        return failure('Too many attempts. Wait a minute and try again.');
      }
      try {
        await auth().api.verifyEmailOTP({ body: { email, otp: code } });
        return text('Email verified. Call login to start.');
      } catch (error) {
        return failure(describeAuthError(error)?.message ?? 'Something went wrong. Try again.');
      }
    },
  );

  server.registerTool(
    'login',
    {
      description:
        'Sign in and get a new read-write Personal key. Finn shows it once. Reconnect with it in the x-api-key header to use the other tools.',
      inputSchema: z.object({ email: z.email(), password: z.string().min(1) }),
    },
    async ({ email, password }) => {
      if (await limited('login')) {
        return failure('Too many attempts. Wait a minute and try again.');
      }
      try {
        const signedIn = await auth().api.signInEmail({ body: { email, password } });
        const key = await auth().api.createApiKey({
          body: {
            name: `MCP login ${today()}`,
            userId: signedIn.user.id,
            permissions: { finn: ['read', 'write'] },
          },
        });
        return text({
          signedInAs: signedIn.user.email,
          personalKey: key.key,
          note: 'Reconnect to Finn with this key in the x-api-key header (or Authorization: Bearer) to use the other tools.',
        });
      } catch (error) {
        return failure(describeAuthError(error)?.message ?? 'Something went wrong. Try again.');
      }
    },
  );

  authed(
    'whoami',
    'Shows the signed-in User and whether this session can write.',
    'read',
    {},
    async (userId) => {
      const who = caller.identity;
      return text({ userId, access: 'access' in who ? who.access : 'read' });
    },
  );

  authed(
    'list_accounts',
    'Lists Accounts with their Balances, in minor units (rupiah or cents).',
    'read',
    {},
    (userId) => listAccounts(userId),
  );

  authed(
    'add_account',
    `Adds an Account from a preset (${accountPresetIds.join(', ')}) or a custom one. ${amountNote}`,
    'write',
    {
      preset: z.string().refine(isAccountPresetId, 'Use one of the listed presets.').optional(),
      name: z.string().optional(),
      icon: z.enum(accountIcons).optional(),
      color: z.enum(accountColors).optional(),
      currency: z.enum(currencies),
      startingBalance: z.number().default(0),
      isDefaultExpense: z.boolean().optional(),
      isDefaultIncome: z.boolean().optional(),
      accountNumber: z.string().max(32).optional(),
      label: z.string().max(40).optional(),
    },
    (userId, input) =>
      addAccount(userId, {
        look:
          input.preset !== undefined && isAccountPresetId(input.preset)
            ? { preset: input.preset }
            : {
                name: input.name ?? 'Account',
                icon: input.icon ?? 'wallet',
                color: input.color ?? accountColors[0],
              },
        currency: input.currency,
        startingBalance: toMinorUnits(input.startingBalance, input.currency),
        isDefaultExpense: input.isDefaultExpense,
        isDefaultIncome: input.isDefaultIncome,
        accountNumber: input.accountNumber ?? null,
        label: input.label ?? null,
      }),
  );

  authed(
    'list_categories',
    'Lists expense and income Categories and Subcategories (parentId is null for top-level Categories), including hidden ones.',
    'read',
    {},
    (userId) => listCategories(userId),
  );

  authed(
    'add_category',
    'Adds a custom Category, or a Subcategory when parentId is given.',
    'write',
    {
      name: z.string().min(1).max(50),
      kind: z.enum(['expense', 'income']),
      parentId: z.string().optional().describe('Optional top-level Category id of the same kind.'),
    },
    (userId, input) =>
      addCategory(userId, {
        name: input.name,
        kind: input.kind,
        parentId: input.parentId ? CategoryId.make(input.parentId) : null,
      }),
  );

  authed(
    'record_transaction',
    `Records an Expense, Income or Transfer. ${amountNote} ${timeZoneNote}`,
    'write',
    {
      kind: z.enum(['expense', 'income', 'transfer']),
      accountId: z
        .string()
        .optional()
        .describe(
          'Optional for Expense or Income when a default expense/income Account is set. Required for a Transfer.',
        ),
      amount: z.number().positive(),
      categoryId: z.string().optional().describe('Required for an Expense or Income.'),
      toAccountId: z.string().optional().describe('Required for a Transfer.'),
      toAmount: z
        .number()
        .positive()
        .optional()
        .describe('Amount received, when the currencies differ.'),
      fee: z.number().min(0).default(0),
      date: z.string().optional().describe('Defaults to today.'),
      note: z.string().max(200).default(''),
    },
    async (userId, input) => {
      const accountsResult = await runUseCase(listAccounts(userId));
      if (!accountsResult.ok) {
        return failure(accountsResult.message);
      }
      const userAccounts = accountsResult.value;
      const resolvedAccountId =
        input.accountId ??
        (input.kind === 'transfer' ? null : defaultAccountForKind(userAccounts, input.kind));
      const sourceAccount = resolvedAccountId
        ? userAccounts.find((a) => a.id === resolvedAccountId)
        : undefined;
      if (!sourceAccount) {
        return failure('That Account does not exist.');
      }
      const currency = sourceAccount.currency;
      const common = { date: input.date ?? today(), note: input.note };
      const effect =
        input.kind === 'transfer'
          ? Effect.gen(function* () {
              const toCurrency =
                userAccounts.find((a) => a.id === input.toAccountId)?.currency ?? currency;
              return yield* recordTransaction(userId, {
                ...common,
                kind: 'transfer',
                accountId: sourceAccount.id,
                toAccountId: AccountId.make(input.toAccountId ?? ''),
                amount: toMinorUnits(input.amount, currency),
                toAmount:
                  input.toAmount === undefined
                    ? undefined
                    : toMinorUnits(input.toAmount, toCurrency),
                fee: toMinorUnits(input.fee, currency),
              });
            })
          : recordTransaction(userId, {
              ...common,
              kind: input.kind,
              accountId: sourceAccount.id,
              categoryId: CategoryId.make(input.categoryId ?? ''),
              amount: toMinorUnits(input.amount, currency),
            });
      const result = await runUseCase(effect);
      return result.ok ? text(result.value) : failure(result.message);
    },
  );

  authed(
    'edit_transaction',
    `Edits an existing Transaction (partial update: only supplied fields change). Cannot change a Transaction's kind or edit a Transfer fee Expense directly. ${amountNote} ${timeZoneNote}`,
    'write',
    {
      id: z.string().min(1).describe('Transaction ID to edit.'),
      accountId: z
        .string()
        .optional()
        .describe('Account ID (source Account for a Transfer). Not editable on Adjustments.'),
      categoryId: z.string().optional().describe('Category ID (for Expense or Income).'),
      toAccountId: z.string().optional().describe('Destination Account ID (for a Transfer).'),
      amount: z
        .number()
        .optional()
        .describe(
          'Amount in major currency units (positive for Expense, Income or Transfer; non-zero signed for Adjustment).',
        ),
      toAmount: z
        .number()
        .positive()
        .optional()
        .describe('Amount received in major currency units, when the currencies differ.'),
      fee: z
        .number()
        .min(0)
        .optional()
        .describe('Transfer fee in major currency units (pass 0 to remove fee).'),
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional()
        .describe('Date as YYYY-MM-DD.'),
      note: z.string().max(200).optional().describe('Note up to 200 characters.'),
    },
    (userId, input) => editMcpTransaction(userId, input),
  );

  authed(
    'delete_transaction',
    'Deletes a Transaction by ID. Deleting a Transfer also removes its fee Expense; deleting a Debt payment marks that Installment unpaid again.',
    'write',
    {
      id: z.string().min(1).describe('Transaction ID to delete.'),
    },
    (userId, input) => deleteMcpTransaction(userId, input.id),
  );

  const templateFields = {
    name: z.string().trim().min(1).max(50),
    kind: z.enum(['expense', 'income']),
    accountId: z.string(),
    categoryId: z.string().describe('A Category of the same kind.'),
    amount: z.number().positive().describe("In the Account's currency."),
    note: z.string().max(200).default(''),
  };

  authed(
    'list_templates',
    'Lists Templates: saved Expenses and Incomes that record_template records again. Amounts are in minor units of the Account currency.',
    'read',
    {},
    (userId) => listTemplates(userId),
  );

  authed(
    'add_template',
    `Saves an Expense or Income as a Template. It records nothing by itself. ${amountNote}`,
    'write',
    templateFields,
    (userId, input) =>
      Effect.flatMap(templateInputOf(userId, input), (values) => addTemplate(userId, values)),
  );

  authed(
    'edit_template',
    `Replaces a Template: pass every field, not only the changed ones. Transactions already recorded from it stay as they are. ${amountNote}`,
    'write',
    { id: z.string().min(1).describe('Template ID from list_templates.'), ...templateFields },
    (userId, input) =>
      Effect.gen(function* () {
        const values = yield* templateInputOf(userId, input);
        yield* editTemplate(userId, TemplateId.make(input.id), values);
        return { updated: true };
      }),
  );

  authed(
    'delete_template',
    'Deletes a Template. Transactions recorded from it stay.',
    'write',
    { id: z.string().min(1).describe('Template ID from list_templates.') },
    (userId, input) =>
      deleteTemplate(userId, TemplateId.make(input.id)).pipe(Effect.as({ deleted: true })),
  );

  authed(
    'record_template',
    `Records a Template's Expense or Income once on each date. Pass several dates to record a repeated one in a single call. Calling it again records them again. ${timeZoneNote}`,
    'write',
    {
      id: z.string().min(1).describe('Template ID from list_templates.'),
      dates: z.array(z.iso.date()).min(1).max(366).optional().describe('Defaults to today.'),
    },
    (userId, input) => recordTemplate(userId, TemplateId.make(input.id), input.dates ?? [today()]),
  );

  authed(
    'period_summary',
    `Shows one Period's Transactions and income and expense totals per Category. period is YYYY-MM (the month it ends in); omit it for the current Period.`,
    'read',
    {
      period: z
        .string()
        .regex(/^\d{4}-\d{2}$/)
        .optional(),
    },
    (userId, input) =>
      Effect.gen(function* () {
        const [view, categories] = yield* Effect.all([
          periodView(userId, input.period, today()),
          listCategories(userId),
        ]);
        const byId = new Map(categories.map((c) => [c.id, c]));
        return {
          ...view,
          totals: view.totals.map((t) => ({
            ...t,
            parentId: byId.get(t.categoryId)?.parentId ?? null,
          })),
        };
      }),
  );

  authed(
    'list_budgets',
    `Lists Budgets for one Period (limits, spent, remaining, status, and unbudgeted spending) in minor units. period is YYYY-MM; omit it for the current Period.`,
    'read',
    {
      period: z
        .string()
        .regex(/^\d{4}-\d{2}$/)
        .optional(),
    },
    (userId, input) => budgetPeriodView(userId, input.period, today()),
  );

  authed(
    'set_budget',
    `Sets a named spending Budget on an expense Category or Subcategory from effectiveFrom (YYYY-MM, defaults to current Period) onward. ${amountNote}`,
    'write',
    {
      name: z.string().min(1).max(50).optional().describe("Defaults to the Category's name."),
      categoryId: z.string(),
      amount: z.number().positive(),
      currency: z.enum(currencies).default('IDR'),
      effectiveFrom: z
        .string()
        .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
        .optional()
        .describe(
          'YYYY-MM Period key; defaults to the current Period. Past Periods are read-only.',
        ),
    },
    (userId, input) =>
      setBudget(
        userId,
        {
          name: input.name,
          categoryId: CategoryId.make(input.categoryId),
          amount: toMinorUnits(input.amount, input.currency),
          currency: input.currency,
          effectiveFrom: input.effectiveFrom,
        },
        today(),
      ),
  );

  authed(
    'remove_budget',
    'Removes a Budget on an expense Category or Subcategory from effectiveFrom (YYYY-MM, defaults to current Period) onward.',
    'write',
    {
      categoryId: z.string(),
      effectiveFrom: z
        .string()
        .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
        .optional()
        .describe(
          'YYYY-MM Period key; defaults to the current Period. Past Periods are read-only.',
        ),
    },
    (userId, input) =>
      removeBudget(
        userId,
        {
          categoryId: CategoryId.make(input.categoryId),
          effectiveFrom: input.effectiveFrom,
        },
        today(),
      ),
  );

  authed(
    'list_subscriptions',
    'Lists Subscriptions with their price and next due date.',
    'read',
    {},
    (userId) => listSubscriptions(userId),
  );

  authed(
    'add_subscription',
    `Adds a Subscription that posts an Expense on each due date. ${amountNote} ${timeZoneNote}`,
    'write',
    {
      name: z.string().min(1).max(80),
      accountId: z.string(),
      categoryId: z.string(),
      currency: z.enum(currencies).default('IDR'),
      basePrice: z.number().positive(),
      taxPercent: z.number().min(0).max(100).optional(),
      taxAmount: z.number().min(0).optional(),
      frequency,
      start: z.string().describe('First due date.'),
      end: z.string().optional(),
    },
    (userId, input) =>
      addSubscription(
        userId,
        {
          name: input.name,
          accountId: AccountId.make(input.accountId),
          categoryId: CategoryId.make(input.categoryId),
          currency: input.currency,
          basePrice: toMinorUnits(input.basePrice, input.currency),
          tax:
            input.taxAmount !== undefined
              ? { kind: 'fixed', amount: toMinorUnits(input.taxAmount, input.currency) }
              : { kind: 'percent', basisPoints: Math.round((input.taxPercent ?? 0) * 100) },
          frequency: input.frequency,
          start: input.start,
          end: input.end ?? null,
        },
        today(),
      ),
  );

  authed('list_salaries', 'Lists Salaries with their next Payday.', 'read', {}, (userId) =>
    listSalaries(userId),
  );

  authed(
    'add_salary',
    `Adds a Salary that posts an Income on each Payday. ${amountNote} ${timeZoneNote}`,
    'write',
    {
      name: z.string().min(1).max(80),
      accountId: z.string(),
      currency: z.enum(currencies).default('IDR'),
      amount: z.number().positive().describe('Take-home pay.'),
      frequency,
      start: z.string().describe('First Payday.'),
      end: z.string().optional(),
      moveWeekendToFriday: z.boolean().default(true),
    },
    (userId, input) =>
      addSalary(
        userId,
        {
          name: input.name,
          accountId: AccountId.make(input.accountId),
          currency: input.currency,
          amount: toMinorUnits(input.amount, input.currency),
          frequency: input.frequency,
          start: input.start,
          end: input.end ?? null,
          moveWeekendToFriday: input.moveWeekendToFriday,
        },
        today(),
      ),
  );

  authed(
    'pay_salary_early',
    `Records today's Income for a Salary ahead of its Payday, for any amount. It replaces that Payday, and works once per Salary each month. ${amountNote}`,
    'write',
    {
      salaryId: z.string(),
      amount: z.number().positive().describe("In the Salary's currency."),
    },
    (userId, input) =>
      Effect.gen(function* () {
        const salary = (yield* listSalaries(userId)).find((s) => s.id === input.salaryId);
        if (!salary) {
          return yield* Effect.fail(new SalaryNotFound());
        }
        return yield* paySalaryEarly(
          userId,
          salary.id,
          toMinorUnits(input.amount, salary.currency),
          today(),
        );
      }),
  );

  authed(
    'list_debts',
    'Lists Debts with Installments, Remaining debt, Overdue counts, Installments grouped by Payday, and Net worth.',
    'read',
    {},
    (userId) => debtsView(userId, today()),
  );

  const debtTerms = {
    lenderPreset: z.string(),
    label: z.string().max(80).optional().describe('What the Debt is for, such as "New phone".'),
    currency: z.enum(currencies).default('IDR'),
    tenor: z.number().int().min(1).max(120).optional().describe('Number of months.'),
    dueDay: z.number().int().min(1).max(31).optional(),
    dueDate: z.string().optional().describe('Due date of a Debt repaid once.'),
    minimumPercent: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .describe(
        "A credit card's Minimum payment, as a percent of what is owed. Only with dueDate. Once it is paid, the rest moves to the next month.",
      ),
  };

  authed(
    'add_debt',
    `Adds a Debt. Lender presets: ${lenderPresets.map((p) => p.id).join(', ')}. Use gopay for GoPayLater and shopeepay for SPayLater. Use other for anyone else and say who in label. For monthly Installments pass tenor and dueDay; for a Debt repaid once pass dueDate instead. ${amountNote} ${timeZoneNote}`,
    'write',
    {
      ...debtTerms,
      amount: z
        .number()
        .positive()
        .describe('Amount of each Installment, with interest and fees included.'),
      start: z.string().optional().describe('Date taken on; defaults to today.'),
      disbursedToAccountId: z.string().optional().describe('Account that received a cash loan.'),
      disbursedAmount: z
        .number()
        .positive()
        .optional()
        .describe('Amount that reached the Account; defaults to the total to repay.'),
    },
    (userId, input) =>
      Effect.gen(function* () {
        const repayment = yield* repaymentOf(input);
        return yield* addDebt(userId, {
          lender: { preset: input.lenderPreset },
          label: input.label ?? null,
          currency: input.currency,
          amount: toMinorUnits(input.amount, input.currency),
          start: input.start ?? today(),
          repayment,
          disbursement:
            input.disbursedToAccountId === undefined
              ? null
              : {
                  accountId: AccountId.make(input.disbursedToAccountId),
                  amount: toMinorUnits(
                    input.disbursedAmount ?? input.amount * (input.tenor ?? 1),
                    input.currency,
                  ),
                },
        });
      }),
  );

  authed(
    'edit_debt',
    `Replaces the terms of a Debt: pass every field, not only the changed ones. Paid Installments stay as they are. For a credit card's next statement, pass its new total as amount and its new dueDate. A Debt with payments cannot change its currency or switch between monthly and one time. ${amountNote} ${timeZoneNote}`,
    'write',
    {
      id: z.string().min(1).describe('Debt ID from list_debts.'),
      ...debtTerms,
      amount: z
        .number()
        .min(0)
        .describe(
          'Amount of each unpaid Installment. For a Debt repaid once, what is left to pay; 0 closes one that already has payments.',
        ),
      start: z.string().describe('Date taken on.'),
    },
    (userId, input) =>
      Effect.gen(function* () {
        const repayment = yield* repaymentOf(input);
        yield* editDebt(userId, DebtId.make(input.id), {
          lender: { preset: input.lenderPreset },
          label: input.label ?? null,
          currency: input.currency,
          amount: toMinorUnits(input.amount, input.currency),
          start: input.start,
          repayment,
        });
        return { updated: true };
      }),
  );

  authed(
    'pay_installment',
    `Pays an Installment from an Account: records an Expense in Debt Payment. A Debt repaid once also takes less than the full amount: the rest stays on the due date until the Minimum payment is met, then moves to the next month. ${timeZoneNote}`,
    'write',
    {
      installmentId: z.string(),
      accountId: z.string(),
      date: z.string().optional(),
      amount: z
        .number()
        .positive()
        .optional()
        .describe("In the Debt's major currency units; defaults to the full Installment."),
    },
    (userId, input) =>
      Effect.gen(function* () {
        const installmentId = InstallmentId.make(input.installmentId);
        const { debts } = yield* debtsView(userId, today());
        const debt = debts.find((d) => d.installments.some((i) => i.id === installmentId));
        if (!debt) {
          return yield* Effect.fail(new DebtNotFound());
        }
        return yield* payInstallment(userId, {
          installmentId,
          accountId: AccountId.make(input.accountId),
          date: input.date ?? today(),
          amount:
            input.amount === undefined ? undefined : toMinorUnits(input.amount, debt.currency),
        });
      }),
  );

  authed(
    'delete_debt',
    'Permanently deletes a Debt and its Installments, paid or not. Payments and the disbursement stay as Transactions. Confirm with the User first.',
    'write',
    { id: z.string().min(1).describe('Debt ID from list_debts.') },
    (userId, input) => deleteDebt(userId, DebtId.make(input.id)).pipe(Effect.as({ deleted: true })),
    { destructiveHint: true },
  );

  authed('net_worth', 'Account Balances minus Remaining debt, in rupiah.', 'read', {}, (userId) =>
    netWorth(userId),
  );

  authed(
    'reset_data',
    'Permanently deletes everything the User has recorded: Accounts, Transactions, Budgets, Subscriptions, Salaries, Debts, Templates and custom Categories, and restores default preferences. Sign-in details and Personal keys stay. Call it without confirmation first: it deletes nothing and returns what would be deleted plus a confirmation phrase. Show that to the User and pass the phrase back only after they explicitly agree.',
    'write',
    {
      confirmation: z
        .string()
        .optional()
        .describe('The exact phrase from the preview. Send it only after the User agrees.'),
    },
    (userId, input) => resetMcpData(userId, input.confirmation),
    { destructiveHint: true },
  );

  return server;
};

const personalKeyFrom = (headers: Headers) =>
  headers.get('x-api-key') ??
  headers.get('authorization')?.match(/^Bearer\s+(finn_\S+)$/i)?.[1] ??
  null;

const callerOf = async (request: Request): Promise<Caller> => {
  const clientIp = request.headers.get('cf-connecting-ip') ?? 'unknown';
  const key = personalKeyFrom(request.headers);
  if (key === null) {
    return { clientIp, identity: { error: notSignedIn } };
  }
  const result = await auth().api.verifyApiKey({ body: { key } });
  if (!result.valid || !result.key) {
    return {
      clientIp,
      identity: { error: 'Finn refused the Personal key: it is unknown, revoked or expired.' },
    };
  }
  const granted = result.key.permissions?.finn ?? [];
  return {
    clientIp,
    identity: {
      userId: UserId.make(result.key.referenceId),
      access: granted.includes('write') ? 'write' : 'read',
    },
  };
};

// Serves /mcp. Each request gets a fresh server bound to its own caller, so
// requests never share an identity.
export const serveMcp = async (request: Request, env: Env, context: ExecutionContext) => {
  const caller = await callerOf(request);
  return createMcpHandler(() => createFinnMcpServer(caller), { route: '/mcp' })(
    request,
    env,
    context,
  );
};
