---
name: finn
description: Connects to and operates Finn through its stateless MCP server at /mcp or Personal key API. Covers browserless sign-up, email verification, Personal key authentication, Accounts, Categories and Subcategories, Budgets, Transactions, Subscriptions, Salaries, Debts, and Net worth. Use when an agent needs to register on Finn, connect with a Personal key, or query and record personal finance data.
---

# Using Finn

Finn tracks where a User's money lives (Accounts), how it moves (Transactions, Subscriptions, Salaries), and what is owed (Debts).

## Connect and authenticate

Finn serves a stateless Streamable HTTP MCP server at `<finn-url>/mcp`.

### Option A: Register without a browser

1. Add Finn to your MCP client without credentials:

```json
{
  "mcpServers": {
    "finn": {
      "type": "http",
      "url": "https://<your-finn-host>/mcp"
    }
  }
}
```

2. Call `register` with `name`, `email`, and `password` (8 to 128 characters). Finn sends a 6-digit code to that email.
3. Ask the User for the 6-digit code, then call `verify_email` with `email` and `code`.
4. Call `login` with `email` and `password`. Finn returns a read-write Personal key (`finn_...`) once.
5. Add that key to the MCP client config and reconnect:

```json
{
  "mcpServers": {
    "finn": {
      "type": "http",
      "url": "https://<your-finn-host>/mcp",
      "headers": {
        "x-api-key": "finn_..."
      }
    }
  }
}
```

`register`, `verify_email`, and `login` share a limit of 10 calls per minute per IP and tool.

### Option B: Connect with an existing Personal key

1. Ask the User to create a Personal key in Finn Settings (`Read only` or `Read and write`).
2. Configure the MCP client with `x-api-key: finn_...` (or `Authorization: Bearer finn_...`) against `<finn-url>/mcp`.
3. Call `whoami` to confirm the `userId` and whether `access` is `read` or `write`.

Notes on Personal keys:
- Read-only keys fail on write tools.
- Keys cannot create or revoke other keys.
- Direct HTTP `POST` calls to TanStack Start server functions (outside `/mcp`) also require `Origin: <finn-url>`.

## Core rules

- **Amounts in vs out**: MCP tool inputs take **major units** (`45000` for Rp45.000, `12.5` for US$12.50). Read outputs like `list_accounts` return Balances in **minor units** (rupiah for `IDR`, cents for `USD`).
- **Dates and time zone**: Format dates as `YYYY-MM-DD` in `Asia/Jakarta`. Daily schedules (Subscriptions and Salaries) post at midnight `Asia/Jakarta` and do not backfill dates before today.
- **Derived Balances**: Never look for a tool to edit an Account Balance directly. Balances derive from `startingBalance` plus Transactions.
- **Debts vs Accounts**: A Debt is separate from an Account. Creating a Debt is not a Transaction unless `disbursedToAccountId` is provided, which records `disbursedAmount` as an Income in `Loan Disbursement`.

## Recommended workflow

1. Call `whoami` to verify credentials and access level.
2. Read existing IDs before writing: call `list_accounts` and `list_categories` (hidden Categories still appear in the list).
3. Record movements or inspect summaries with the tools below.

## MCP tools

### Unauthenticated tools

- `register` (`name`, `email`, `password`): Creates a login and emails a 6-digit verification code.
- `verify_email` (`email`, `code`): Verifies the email with the 6-digit code.
- `login` (`email`, `password`): Returns `signedInAs` and a read-write `personalKey`.

### Read tools (`read` or `write` key)

- `whoami` (): Returns `userId` and `access` (`read` or `write`).
- `list_accounts` (): Lists Accounts with `balance` in minor units.
- `list_categories` (): Lists expense and income Categories and Subcategories (`parentId` is `null` for top-level Categories), including hidden ones.
- `period_summary` (`period?`): Shows Transactions and per-Category totals (with `parentId`) for `YYYY-MM` (named for the month the Period ends in). Omit `period` for the current Period.
- `list_budgets` (`period?`): Lists Budgets for `YYYY-MM` (limits, spent, remaining, status, and unbudgeted spending) in minor units. Omit `period` for the current Period.
- `list_subscriptions` (): Lists Subscriptions with price and next due date.
- `list_salaries` (): Lists Salaries with next Payday.
- `list_debts` (): Lists Debts, Installments, Remaining debt, Overdue counts, Payday groupings, and Net worth.
- `net_worth` (): Total Account Balances minus Remaining debt in `IDR` (returns `null` if an `IDR`/`USD` Exchange rate is missing).

### Write tools (`write` key only)

- `add_account` (`currency`, `startingBalance?`, plus `preset` or custom `name`, `icon`, `color`):
  - `currency`: `IDR` or `USD`.
  - `preset`: `bca`, `mandiri`, `bri`, `bni`, `bsi`, `jago`, `seabank`, `blu`, `jenius`, `gopay`, `ovo`, `dana`, `shopeepay`, `linkaja`, `cash`.
  - Custom `icon`: `bank`, `wallet`, `cash`, `card`, `phone`, `piggy-bank`, `briefcase`, `gift`.
  - Custom `color`: `#2563eb`, `#0891b2`, `#059669`, `#65a30d`, `#d97706`, `#dc2626`, `#db2777`, `#7c3aed`, `#475569`.
- `add_category` (`name`, `kind`, `parentId?`): Adds a custom `expense` or `income` Category, or a Subcategory when `parentId` points to a top-level Category of the same kind.
- `set_budget` (`categoryId`, `amount`, `name?`, `currency?`, `effectiveFrom?`): Sets a named spending Budget on an expense Category or Subcategory from `effectiveFrom` (`YYYY-MM`, defaults to the current Period) onward. `name` defaults to the Category's name. Past Periods are read-only.
- `remove_budget` (`categoryId`, `effectiveFrom?`): Removes a Budget on an expense Category or Subcategory from `effectiveFrom` (`YYYY-MM`, defaults to the current Period) onward. Past Periods are read-only.
- `record_transaction` (`kind`, `accountId`, `amount`, `categoryId?`, `toAccountId?`, `toAmount?`, `fee?`, `date?`, `note?`):
  - `kind`: `expense`, `income`, or `transfer`.
  - Pass `categoryId` for `expense` or `income`.
  - Pass `toAccountId` for `transfer` (and `toAmount` when currencies differ; `fee` records an Expense in `Admin Fees` on `accountId`).
- `add_subscription` (`name`, `accountId`, `categoryId`, `basePrice`, `frequency`, `start`, `currency?`, `taxPercent?`, `taxAmount?`, `end?`):
  - `frequency`: `{ unit: 'day' | 'week' | 'month' | 'year', every?: number }`.
  - Pass either `taxPercent` or `taxAmount` (defaults to `0` if omitted).
- `add_salary` (`name`, `accountId`, `amount`, `frequency`, `start`, `currency?`, `end?`, `moveWeekendToFriday?`):
  - `amount` is take-home pay. `moveWeekendToFriday` defaults to `true`.
- `pay_salary_early` (`salaryId`, `amount`): Records an Income dated today in place of this month's Payday, or of the next Payday when this month has none. `amount` can differ from the usual pay. A Salary can be paid once a month.
- `add_debt` (`lenderPreset`, `amount`, plus `tenor` and `dueDay`, or `dueDate` and `minimumPercent?`, `label?`, `currency?`, `start?`, `disbursedToAccountId?`, `disbursedAmount?`):
  - `lenderPreset`: `bca`, `mandiri`, `bri`, `bni`, `bsi`, `jago`, `seabank`, `blu`, `jenius`, `gopay`, `ovo`, `dana`, `shopeepay`, `linkaja`, `kredivo`, `akulaku`, `indodana`, `other`. Use `gopay` for GoPayLater and `shopeepay` for SPayLater.
  - `label` says what the Debt is for. With `other`, say who it is owed to as well.
  - `amount` is one Installment, with interest and fees included. `tenor` is 1 to 120 months; `dueDay` is 1 to 31. For a Debt repaid once, pass `dueDate` alone.
  - For a credit card, add `minimumPercent` (1 to 100), the least it asks for each month as a percent of what is owed.
- `edit_debt` (`id`, `start`, and the fields of `add_debt` without the disbursement): Replaces the terms of a Debt, so pass every field. Paid Installments stay. For a Debt repaid once, `amount` is what is left to pay: enter a credit card's next statement by passing its new total and `dueDate`.
- `pay_installment` (`installmentId`, `accountId`, `date?`, `amount?`): Marks an Installment paid by recording an Expense in `Debt Payment`. A Debt repaid once takes less than the full `amount`: the rest stays on its due date until the Minimum payment is met, then moves to the next month.
- `delete_debt` (`id`): Permanently deletes a Debt and its Installments. Payments and the disbursement stay as Transactions. Confirm with the User first.
- `reset_data` (`confirmation?`): Permanently deletes everything the User recorded and restores default preferences. Sign-in details and Personal keys stay.
  - Call it without `confirmation` first. It deletes nothing and returns `willDelete` counts and a `confirmation` phrase.
  - Show the User the counts and say that a reset cannot be undone. Send the phrase back only after they explicitly agree. If the record count changed in between, Finn asks again.
