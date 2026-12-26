# Part payments split the Installment

A credit card lets its holder pay less than the statement total. Finn records a card as a Debt repaid once, with an optional Minimum payment percent. Paying less than the full amount splits the Installment in two: a paid part, linked to its Expense, and an unpaid rest. The rest keeps its due date until the Minimum payment is met, then moves to the same due day of the next month.

## Considered Options

- **A payments table with many payments per Installment.** This models a payment directly, but Remaining debt, Net worth history, the bills calendar and the "deleting the Expense undoes it" rule all read `installment.paid_by`. Each would need a second source.
- **Calculating card interest.** Finn dropped interest calculation for Debts in favour of the amounts the Lender states. A card's interest also depends on purchase dates that Finn does not record.

## Consequences

- Remaining debt is still the sum of unpaid Installments, and each paid Installment still has one Expense.
- Interest and new purchases enter Finn when the User edits the Debt to the next statement's total.
- Deleting a part payment would leave two unpaid Installments, so Finn joins them on the earlier due date.
- Monthly Debts do not take part payments.
