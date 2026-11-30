# Debts are separate from Accounts and Transactions

A Debt is not an Account, and taking one on is not a Transaction. Transactions record cash flow only, so a paylater purchase shows up as spending when each installment is paid, not on the day of purchase. Paying an installment creates an Expense in the "Debt Payment" System category. A cash loan can optionally record an Income into the Account that received the money.

## Considered Options

- **Debt as a liability Account.** Purchases on credit would raise the Debt's Balance, and repayments would be Transfers into it. This is the standard double-entry model. We rejected it because Finn tracks cash flow per Period, and counting a Rp3.000.000 paylater purchase in the month of purchase misstates that month's spending.

## Consequences

- The amount still owed on a Debt is derived from its terms and its paid installments, not from Transactions.
- Net worth is Account Balances minus the amount still owed on Debts.
