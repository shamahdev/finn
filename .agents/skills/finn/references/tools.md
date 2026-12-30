# Finn MCP Tool Reference

All input amounts use **major units** (`45000` for Rp45.000, `12.5` for US$12.50). All dates use `YYYY-MM-DD` in `Asia/Jakarta`. All Periods use `YYYY-MM` (named for the month the Period ends in).

## Unauthenticated Tools

- `register` (`name`, `email`, `password`): Creates a Finn login and emails a 6-digit code. `password` must be 8 to 128 characters.
- `verify_email` (`email`, `code`): Verifies the email with the 6-digit code.
- `login` (`email`, `password`): Returns `signedInAs` and a read-write `personalKey` once.

## Read Tools (`read` or `write` Personal key)

- `whoami` (): Returns `userId` and `access` (`read` or `write`).
- `list_accounts` (): Lists Accounts with `balance` in minor units.
- `list_categories` (): Lists expense and income Categories and Subcategories (`parentId` is `null` for top-level Categories), including hidden ones.
- `period_summary` (`period?`): Returns Transactions and per-Category income and expense totals (with `parentId`) for `period` (`YYYY-MM`). Omit `period` for the current Period.
- `list_budgets` (`period?`): Lists Budgets for `period` (`YYYY-MM`), including limits, spent, remaining, status, and unbudgeted spending in minor units. Omit `period` for the current Period.
- `list_subscriptions` (): Lists Subscriptions with price and next due date.
- `list_salaries` (): Lists Salaries with next Payday.
- `list_templates` (): Lists Templates (saved Expenses and Incomes) with `amount` in minor units.
- `list_debts` (): Lists Debts, Installments, Remaining debt, Overdue counts, Payday groupings, and Net worth.
- `net_worth` (): Returns Total balance minus Remaining debt in `IDR` minor units, or `null` if an `IDR`/`USD` Exchange rate is missing.

## Write Tools (`write` Personal key only)

### Accounts and Categories

- `add_account` (`currency`, `startingBalance?`, plus `preset` or custom `name`, `icon`, `color`; optional `isDefaultExpense?`, `isDefaultIncome?`, `accountNumber?`, `label?`):
  - `currency`: `IDR` or `USD`.
  - `preset` (Account presets): `bca`, `mandiri`, `bri`, `bni`, `bsi`, `jago`, `seabank`, `blu`, `jenius`, `gopay`, `ovo`, `dana`, `shopeepay`, `linkaja`, `cash`.
  - Custom `icon`: `bank`, `wallet`, `cash`, `card`, `phone`, `piggy-bank`, `briefcase`, `gift`.
  - Custom `color`: `#2563eb`, `#0891b2`, `#059669`, `#65a30d`, `#d97706`, `#dc2626`, `#db2777`, `#7c3aed`, `#475569`.
  - `accountNumber`: up to 32 characters. `label`: up to 40 characters.
- `add_category` (`name`, `kind`, `parentId?`): Adds a custom `expense` or `income` Category, or a Subcategory when `parentId` references a top-level Category of the same kind.

### Transactions

- `record_transaction` (`kind`, `amount`, `accountId?`, `categoryId?`, `toAccountId?`, `toAmount?`, `fee?`, `date?`, `note?`):
  - `kind`: `expense`, `income`, or `transfer`.
  - `accountId`: Optional for `expense` or `income` when a default expense or income Account is set; required for `transfer`.
  - `categoryId`: Required for `expense` or `income`.
  - `toAccountId`: Required for `transfer`. Pass `toAmount` when currencies differ. `fee` records an Expense in `Admin Fees` on `accountId`.
  - `date`: Defaults to today. `note`: up to 200 characters.
- `edit_transaction` (`id`, `accountId?`, `categoryId?`, `toAccountId?`, `amount?`, `toAmount?`, `fee?`, `date?`, `note?`):
  - Partial update: only supplied fields change.
  - Cannot change `kind` or edit a Transfer fee Expense directly.
  - An `adjustment` only accepts `amount` (non-zero signed), `date`, and `note`.
  - Pass `fee: 0` on a Transfer to remove its fee.
- `delete_transaction` (`id`): Deletes a Transaction by ID. Deleting a Transfer also removes its fee Expense. Deleting a Debt payment marks that Installment unpaid again.

### Templates

- `add_template` (`name`, `kind`, `accountId`, `categoryId`, `amount`, `note?`): Saves an `expense` or `income` to record again later. It records nothing by itself. `name`: up to 50 characters. `amount` is in the Account's currency.
- `edit_template` (`id`, plus every `add_template` field): Full replacement. Transactions already recorded from the Template stay unchanged.
- `delete_template` (`id`): Deletes a Template. Transactions recorded from it stay.
- `record_template` (`id`, `dates?`): Records the Template once on each date and returns `recorded`, the number of Transactions. `dates` takes 1 to 366 dates and defaults to today. Calling it again records them again.

### Budgets

- `set_budget` (`categoryId`, `amount`, `name?`, `currency?`, `effectiveFrom?`): Sets a named Budget on an expense Category or Subcategory from `effectiveFrom` (`YYYY-MM`, defaults to current Period) onward. `name` defaults to the Category's name. `currency` defaults to `IDR`. Past Periods are read-only.
- `remove_budget` (`categoryId`, `effectiveFrom?`): Removes a Budget on an expense Category or Subcategory from `effectiveFrom` (`YYYY-MM`, defaults to current Period) onward. Past Periods are read-only.

### Subscriptions and Salaries

- `add_subscription` (`name`, `accountId`, `categoryId`, `basePrice`, `frequency`, `start`, `currency?`, `taxPercent?`, `taxAmount?`, `end?`):
  - `frequency`: `{ unit: 'day' | 'week' | 'month' | 'year', every?: number }` (`every` defaults to `1`, max `366`).
  - Pass either `taxPercent` (0 to 100) or `taxAmount` (defaults to `0`). `currency` defaults to `IDR`.
- `add_salary` (`name`, `accountId`, `amount`, `frequency`, `start`, `currency?`, `end?`, `moveWeekendToFriday?`):
  - `amount` is take-home pay. `currency` defaults to `IDR`. `moveWeekendToFriday` defaults to `true`.
- `pay_salary_early` (`salaryId`, `amount`): Records an Income dated today in the Salary's currency in place of this month's Payday (or the next Payday when this month has none). `amount` can differ from usual pay. Works once per Salary per month.

### Debts

- `add_debt` (`lenderPreset`, `amount`, plus `tenor` and `dueDay`, or `dueDate` and `minimumPercent?`, `label?`, `currency?`, `start?`, `disbursedToAccountId?`, `disbursedAmount?`):
  - `lenderPreset`: `bca`, `mandiri`, `bri`, `bni`, `bsi`, `jago`, `seabank`, `blu`, `jenius`, `gopay`, `ovo`, `dana`, `shopeepay`, `linkaja`, `kredivo`, `akulaku`, `indodana`, `other`.
  - Use `gopay` for GoPayLater and `shopeepay` for SPayLater. Use `other` for anyone else and identify the Lender in `label`.
  - `amount` is one Installment, including interest and fees. `currency` defaults to `IDR`. `start` defaults to today.
  - For monthly Installments, pass `tenor` (1 to 120) and `dueDay` (1 to 31). For a Debt repaid once, pass `dueDate` alone (plus optional `minimumPercent` from 1 to 100 for a credit card's Minimum payment).
  - Pass `disbursedToAccountId` (and optional `disbursedAmount`) for a cash loan to record an Income in `Loan Disbursement`.
- `edit_debt` (`id`, `start`, `lenderPreset`, `amount`, plus `tenor` and `dueDay`, or `dueDate` and `minimumPercent?`, `label?`, `currency?`):
  - Full replacement: pass every field, not only changed ones. Paid Installments stay unchanged.
  - A Debt with payments cannot change its currency or switch between monthly and one-time repayment.
  - For a Debt repaid once, `amount` is what is left to pay (`0` closes one that already has payments). For a credit card's next statement, pass the new total as `amount` and the new `dueDate`.
- `pay_installment` (`installmentId`, `accountId`, `date?`, `amount?`): Records an Expense in `Debt Payment`. A Debt repaid once accepts less than the full `amount`: the rest stays on its due date until the Minimum payment is met, then moves to the next month.
- `delete_debt` (`id`): Permanently deletes a Debt and its Installments. Payments and disbursements remain as Transactions. Confirm with the User first.

### Reset

- `reset_data` (`confirmation?`): Permanently deletes all User-recorded data and restores default preferences. Sign-in details and Personal keys stay.
  1. Call without `confirmation` first to preview `willDelete` counts and receive a `confirmation` phrase.
  2. Show the counts to the User and state that a Reset cannot be undone.
  3. Call again with `confirmation` only after explicit User agreement.
