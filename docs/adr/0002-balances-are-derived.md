# Balances are derived, never stored

An Account's Balance is its Starting balance plus the effect of all its Transactions. Nothing writes a Balance directly. When the Balance in Finn differs from the bank's figure, the User records an Adjustment, so every change to a Balance has a dated entry in the history.

A stored, editable Balance would be simpler to read, but it hides why the number changed and lets it drift from the Transactions.
