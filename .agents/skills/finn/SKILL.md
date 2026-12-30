---
name: finn
description: Connects to and operates Finn through its stateless Streamable HTTP MCP server at /mcp using a Personal key. Covers browserless sign-up, email verification, Accounts, Categories and Subcategories, Budgets, Transactions, Templates, Subscriptions, Salaries, Debts, and Net worth. Use when registering on Finn, connecting with a Personal key, or querying, recording, editing, or deleting personal finance data. Do not use for editing Finn source code, running local repository tests, importing bank Statements in the browser, or managing unrelated finance apps.
---

# Operating Finn via MCP

Finn tracks where a User's money lives (Accounts), how it moves (Transactions, Subscriptions, Salaries), and what is owed (Debts) through a stateless Streamable HTTP MCP server at `<finn-url>/mcp`.

## Core Rules

- **Amounts in vs out:** Pass all MCP tool input amounts in **major units** (`45000` for Rp45.000, `12.5` for US$12.50). Read outputs such as `list_accounts`, `list_budgets`, `list_debts`, and `net_worth` return amounts in **minor units** (rupiah for `IDR`, cents for `USD`).
- **Dates and time zone:** Format all dates as `YYYY-MM-DD` and Periods as `YYYY-MM` in `Asia/Jakarta`. Daily schedules (Subscriptions and Salaries) post at midnight `Asia/Jakarta` and do not backfill dates before today.
- **Derived Balances:** Never search for a tool to edit an Account Balance directly. Balances derive from `startingBalance` plus Transactions.
- **Debts vs Accounts:** Treat every Debt as separate from Accounts. Creating a Debt is not a Transaction unless `disbursedToAccountId` is provided, which records `disbursedAmount` as an Income in `Loan Disbursement`.
- **Destructive actions:** Obtain explicit User confirmation before calling `delete_debt` or finalizing `reset_data`.

## Procedures

**Step 1: Verify Connection and Access**
1. If no Personal key (`finn_...`) is configured for `<finn-url>/mcp`, read `references/auth-and-setup.md` and copy the client structure from `assets/mcp-config.json` to register or connect.
2. Call `whoami` to verify `userId` and `access` (`read` or `write`).
3. If the task modifies data and `access` is `read`, stop and ask the User for a `Read and write` Personal key.

**Step 2: Load Current IDs Before Writing**
1. If the task only reads data, skip to Step 3.
2. Call `list_accounts` and `list_categories` before creating or editing Transactions, Budgets, Subscriptions, Salaries, or Debts. Hidden Categories still appear in `list_categories`.
3. When the User repeats an Expense or Income, call `list_templates` first. If one matches, `record_template` records it on one or more dates.
4. Call `list_salaries`, `list_debts`, or `period_summary` when targeting an existing Salary, Debt, Installment, or Transaction ID. Never guess IDs.

**Step 3: Execute MCP Tools**
1. Read `references/tools.md` for exact tool signatures, optional fields, Account presets, icons, colors, and Lender presets.
2. Convert any User-stated values into major units and `YYYY-MM-DD` dates before calling write tools.
3. For `reset_data`, call it without `confirmation` first, show the returned `willDelete` counts to the User, state that a Reset cannot be undone, and send the exact `confirmation` phrase only after explicit User agreement.

**Step 4: Report Results**
1. Convert minor units from read outputs back to major units when reporting to the User (divide `USD` cents by 100; `IDR` minor units equal rupiah).
2. State the affected Account, Category, Period, or Debt clearly using Finn's terminology.

## Error Handling

- **Not signed in or refused Personal key:** Verify the `x-api-key` or `Authorization: Bearer` header carries an active `finn_...` key. If the key is revoked or expired, read `references/auth-and-setup.md` and ask the User for a new Personal key.
- **Read-only Personal key on a write tool:** Do not retry. Inform the User that the key is read-only and request a `Read and write` Personal key.
- **Auth rate limit exceeded:** `register`, `verify_email`, and `login` allow 10 calls per minute per IP and tool. Wait one minute before retrying.
- **Invalid Account, Category, Debt, or preset:** Refresh IDs with `list_accounts`, `list_categories`, or `list_debts`, and check `references/tools.md` for valid preset values.
- **Cross-currency Transfer or `edit_transaction` error:** Supply `toAmount` when source and destination Accounts use different currencies. When changing an Account to a different currency in `edit_transaction`, also supply `amount` (and `fee` if a Transfer fee exists).
- **Past Period Budget rejection:** `set_budget` and `remove_budget` reject past Periods. Pass the current or a future `YYYY-MM` Period.
- **Stale `reset_data` phrase:** If record counts changed between preview and confirmation, call `reset_data` without `confirmation` again and get fresh User approval for the new counts.
- **`net_worth` returns `null`:** An `IDR`/`USD` Exchange rate is missing. Report the missing rate instead of estimating a conversion.
