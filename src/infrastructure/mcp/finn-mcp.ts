import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { McpAgent } from 'agents/mcp';
import { env } from 'cloudflare:workers';
import { Effect } from 'effect';
import type { Effect as EffectType } from 'effect';
import { z } from 'zod';

import { addAccount, listAccounts } from '../../application/account/manage-accounts';
import { addCategory, listCategories } from '../../application/category/manage-categories';
import { addDebt, debtsView, netWorth, payInstallment } from '../../application/debt/manage-debts';
import { addSalary, listSalaries } from '../../application/salary/manage-salaries';
import {
  addSubscription,
  listSubscriptions,
} from '../../application/subscription/manage-subscriptions';
import { periodView, recordTransaction } from '../../application/transaction/manage-transactions';
import { AccountId } from '../../domain/account/account';
import {
  accountColors,
  accountIcons,
  accountPresetIds,
  isAccountPresetId,
} from '../../domain/account/account-presets';
import { CategoryId } from '../../domain/category/category';
import { InstallmentId } from '../../domain/debt/debt';
import { lenderPresets } from '../../domain/debt/debt-terms';
import { currencies, toMinorUnits } from '../../domain/money/amounts';
import type { Currency } from '../../domain/money/amounts';
import { todayIn } from '../../domain/period/period';
import { frequencyUnits } from '../../domain/schedule/recurrence';
import { UserId } from '../../domain/user/user';
import type { AppServices } from '../../presentation/server/run-use-case';
import { runUseCase } from '../../presentation/server/run-use-case';
import { createAuth } from '../auth/auth';
import { describeAuthError } from '../auth/auth-errors';

// Set by the Worker for each request (src/server.ts): the User of a valid
// Personal key, or why the key was refused, and the caller's IP.
export type McpProps = {
  keyUserId?: string;
  keyAccess?: 'read' | 'write';
  keyError?: string;
  clientIp?: string;
};

// A `login` binds the session to its User (ADR 0003).
type McpState = { userId: string | null };

type Access = 'read' | 'write';
type ToolResult = { content: Array<{ type: 'text'; text: string }>; isError?: boolean };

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

export class FinnMcp extends McpAgent<Env, McpState, McpProps> {
  server = new McpServer({ name: 'Finn', version: '1.0.0' });
  initialState: McpState = { userId: null };

  private identity(): { userId: UserId; access: Access } | { error: string } {
    if (this.props?.keyError) {
      return { error: this.props.keyError };
    }
    if (this.props?.keyUserId) {
      return { userId: UserId.make(this.props.keyUserId), access: this.props.keyAccess ?? 'read' };
    }
    if (this.state.userId) {
      return { userId: UserId.make(this.state.userId), access: 'write' };
    }
    return {
      error:
        'Not signed in. Call login (or register and verify_email first), or connect with a Personal key in the x-api-key header.',
    };
  }

  // Unauthenticated tools share a limit per caller IP.
  private async limited(tool: string): Promise<boolean> {
    const { success } = await env.AUTH_LIMITER.limit({
      key: `${this.props?.clientIp ?? 'unknown'}:${tool}`,
    });
    return !success;
  }

  private authed<Shape extends z.ZodRawShape>(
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
  ) {
    const parse = z.object(shape);
    const inputSchema: z.ZodRawShape = shape;
    this.server.registerTool(name, { description, inputSchema }, async (input) => {
      const who = this.identity();
      if ('error' in who) {
        return failure(who.error);
      }
      if (access === 'write' && who.access !== 'write') {
        return failure('This session uses a read-only Personal key, so it cannot change data.');
      }
      const outcome = run(who.userId, parse.parse(input));
      if (!Effect.isEffect(outcome)) {
        return outcome;
      }
      const result = await runUseCase(outcome);
      return result.ok ? text(result.value ?? 'Done.') : failure(result.message);
    });
  }

  private async currencyOfAccount(userId: UserId, accountId: string): Promise<Currency | null> {
    const result = await runUseCase(listAccounts(userId));
    return result.ok ? (result.value.find((a) => a.id === accountId)?.currency ?? null) : null;
  }

  async init() {
    this.server.registerTool(
      'register',
      {
        description:
          'Create a Finn login with an email and password. Finn emails a 6-digit code; pass it to verify_email.',
        inputSchema: {
          name: z.string().min(1),
          email: z.email(),
          password: z.string().min(8).max(128),
        },
      },
      async ({ name, email, password }) => {
        if (await this.limited('register')) {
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

    this.server.registerTool(
      'verify_email',
      {
        description: 'Verify the email of a new login with the 6-digit code Finn sent.',
        inputSchema: { email: z.email(), code: z.string().regex(/^\d{6}$/) },
      },
      async ({ email, code }) => {
        if (await this.limited('verify_email')) {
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

    this.server.registerTool(
      'login',
      {
        description:
          'Sign in. Binds this session to the User and returns a new read-write Personal key for later sessions. Store it: Finn shows it once.',
        inputSchema: { email: z.email(), password: z.string().min(1) },
      },
      async ({ email, password }) => {
        if (await this.limited('login')) {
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
          this.setState({ userId: signedIn.user.id });
          return text({
            signedInAs: signedIn.user.email,
            personalKey: key.key,
            note: 'Send this key in the x-api-key header to connect later sessions without logging in.',
          });
        } catch (error) {
          return failure(describeAuthError(error)?.message ?? 'Something went wrong. Try again.');
        }
      },
    );

    this.authed(
      'whoami',
      'Shows the signed-in User and whether this session can write.',
      'read',
      {},
      async (userId) => {
        const who = this.identity();
        return text({ userId, access: 'access' in who ? who.access : 'read' });
      },
    );

    this.authed(
      'list_accounts',
      'Lists Accounts with their Balances, in minor units (rupiah or cents).',
      'read',
      {},
      (userId) => listAccounts(userId),
    );

    this.authed(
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
        }),
    );

    this.authed(
      'list_categories',
      'Lists expense and income Categories, including hidden ones.',
      'read',
      {},
      (userId) => listCategories(userId),
    );

    this.authed(
      'add_category',
      'Adds a custom Category.',
      'write',
      { name: z.string().min(1).max(50), kind: z.enum(['expense', 'income']) },
      (userId, input) => addCategory(userId, input),
    );

    this.authed(
      'record_transaction',
      `Records an Expense, Income or Transfer. ${amountNote} ${timeZoneNote}`,
      'write',
      {
        kind: z.enum(['expense', 'income', 'transfer']),
        accountId: z.string(),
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
        const currency = await this.currencyOfAccount(userId, input.accountId);
        if (!currency) {
          return failure('That Account does not exist.');
        }
        const common = { date: input.date ?? today(), note: input.note };
        const effect =
          input.kind === 'transfer'
            ? Effect.gen(function* () {
                const toCurrency =
                  (yield* listAccounts(userId)).find((a) => a.id === input.toAccountId)?.currency ??
                  currency;
                return yield* recordTransaction(userId, {
                  ...common,
                  kind: 'transfer',
                  accountId: AccountId.make(input.accountId),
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
                accountId: AccountId.make(input.accountId),
                categoryId: CategoryId.make(input.categoryId ?? ''),
                amount: toMinorUnits(input.amount, currency),
              });
        const result = await runUseCase(effect);
        return result.ok ? text(result.value) : failure(result.message);
      },
    );

    this.authed(
      'period_summary',
      `Shows one Period's Transactions and income and expense totals per Category. period is YYYY-MM (the month it ends in); omit it for the current Period.`,
      'read',
      {
        period: z
          .string()
          .regex(/^\d{4}-\d{2}$/)
          .optional(),
      },
      (userId, input) => periodView(userId, input.period, today()),
    );

    this.authed(
      'list_subscriptions',
      'Lists Subscriptions with their price and next due date.',
      'read',
      {},
      (userId) => listSubscriptions(userId),
    );

    this.authed(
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

    this.authed('list_salaries', 'Lists Salaries with their next Payday.', 'read', {}, (userId) =>
      listSalaries(userId),
    );

    this.authed(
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

    this.authed(
      'list_debts',
      'Lists Debts with Installments, Remaining debt, Overdue counts, Installments grouped by Payday, and Net worth.',
      'read',
      {},
      (userId) => debtsView(userId, today()),
    );

    this.authed(
      'add_debt',
      `Adds a Debt. Lender presets: ${lenderPresets.map((p) => p.id).join(', ')}; or pass lenderName. Rates are percent per month, flat. ${amountNote} ${timeZoneNote}`,
      'write',
      {
        lenderPreset: z.string().optional(),
        lenderName: z.string().optional(),
        currency: z.enum(currencies).default('IDR'),
        principal: z.number().positive(),
        monthlyRatePercent: z.number().min(0).default(0),
        adminFeePercent: z.number().min(0).default(0),
        monthlyFee: z.number().min(0).default(0),
        tenor: z.number().int().min(1).max(120),
        dueDay: z.number().int().min(1).max(31),
        start: z.string().optional().describe('Date taken on; defaults to today.'),
        installment: z.number().positive().optional().describe('Overrides the computed amount.'),
        disbursedToAccountId: z.string().optional(),
      },
      (userId, input) =>
        addDebt(userId, {
          lender:
            input.lenderPreset !== undefined
              ? { preset: input.lenderPreset }
              : { name: input.lenderName ?? '', icon: 'wallet', color: '#475569' },
          currency: input.currency,
          principal: toMinorUnits(input.principal, input.currency),
          monthlyRateBasisPoints: Math.round(input.monthlyRatePercent * 100),
          adminFee: { kind: 'percent', basisPoints: Math.round(input.adminFeePercent * 100) },
          monthlyFee: toMinorUnits(input.monthlyFee, input.currency),
          tenor: input.tenor,
          dueDay: input.dueDay,
          start: input.start ?? today(),
          installment:
            input.installment === undefined
              ? null
              : toMinorUnits(input.installment, input.currency),
          disbursedTo:
            input.disbursedToAccountId === undefined
              ? null
              : AccountId.make(input.disbursedToAccountId),
        }),
    );

    this.authed(
      'pay_installment',
      `Pays an Installment from an Account: records an Expense in Debt Payment. ${timeZoneNote}`,
      'write',
      { installmentId: z.string(), accountId: z.string(), date: z.string().optional() },
      (userId, input) =>
        payInstallment(userId, {
          installmentId: InstallmentId.make(input.installmentId),
          accountId: AccountId.make(input.accountId),
          date: input.date ?? today(),
        }),
    );

    this.authed(
      'net_worth',
      'Account Balances minus Remaining debt, in rupiah.',
      'read',
      {},
      (userId) => netWorth(userId),
    );
  }
}
