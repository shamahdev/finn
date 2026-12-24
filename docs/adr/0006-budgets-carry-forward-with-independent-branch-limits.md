# Budgets carry forward with independent branch limits

A Budget is stored as an effective-from Period entry on an expense Category or Subcategory, carrying forward to future Periods until a later entry changes or removes it. Past Periods are read-only, so editing a Budget in December never rewrites November's history.

Both a parent Category and its Subcategories can hold Budgets at the same time. A parent Budget counts direct Expenses on the parent plus all Expenses in its Subcategories. To avoid double-counting in the total budgeted summary, a budgeted parent provides the limit for its whole branch; if a parent has no Budget, its budgeted Subcategories each count toward the total.

A Budget has a name and does not need a Category. One without a Category covers all spending, so it counts every Expense in the Period. Transactions do not point at a Budget, which leaves the Category as the only way to narrow one down. A Category holds one Budget at a time, and so does all spending. When the all-spending Budget exists, it alone provides the total budgeted limit, because it already includes every Category Budget.

## Considered Options

- **Single mutable limit per Category.** Simpler to store, but raising a limit in one Period rewrites every past Period's budget status.
- **Manual per-Period rows.** Preserves history, but forces the User to recreate or copy Budgets every Period.
- **Mutually exclusive or leaf-only Budgets.** Prevents overlapping limits, but cannot express a branch cap with a tighter child limit (such as Rp3.000.000 for Food & Drinks and Rp500.000 for Coffee inside it).

## Consequences

- Removing a Budget from a Period onward records a removal entry for that Period rather than deleting historical rows.
- If the sum of Subcategory Budgets exceeds their parent's Budget, Finn shows a soft warning rather than blocking the save.
- Cross-currency Expenses are converted into the Budget's currency using the Exchange rate on or before the transaction date, falling back to the nearest stored rate if none exists on or before that date.
