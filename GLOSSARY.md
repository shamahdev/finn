# Finn

A personal finance tracker for people in Indonesia. It records where a **User**'s money lives, how it moves, and what is owed.

## Language

### People and access

**User**:
A person who signs in to Finn. Each **User**'s data is fully private to them.
_Avoid_: Account, member, customer

**Personal key**:
A secret a **User** creates so an agent or script can act as them without signing in.
_Avoid_: API key, token

**Reset**:
Deleting everything a **User** has recorded, which leaves them as they were right after signing up. Their sign-in details, passkeys and **Personal keys** stay.
_Avoid_: Delete account, wipe

### Money

**Account**:
A place where a **User**'s money lives, such as a BCA account, a GoPay balance or cash. Each **Account** has one fixed currency. A **Debt** is never an **Account**.
_Avoid_: Source, source of wealth, wallet, pocket

**Archived account**:
An **Account** that is hidden from pickers but keeps its **Transactions** and **Balance**.

**Account preset**:
A ready-made Indonesian bank, e-wallet or cash option that a **User** picks when adding an **Account**, instead of entering a custom name and icon.

**Starting balance**:
The amount an **Account** held when the **User** started tracking it.

**Balance**:
An **Account**'s **Starting balance** plus the effect of all its **Transactions**. It is always derived and never set directly.

**Adjustment**:
A **Transaction** that corrects an **Account**'s **Balance** to match reality.
_Avoid_: Correction, override

### Movement

**Transaction**:
A single movement of cash on a date: an **Expense**, an **Income**, a **Transfer** or an **Adjustment**. Only cash flow is a **Transaction**; taking on a **Debt** is not.
_Avoid_: Entry, record

**Expense**:
A **Transaction** that takes money out of one **Account**.

**Income**:
A **Transaction** that brings money into one **Account**.
_Avoid_: Incoming

**Transfer**:
A **Transaction** that moves money from one **Account** to another **Account** that belongs to the same **User**. It changes neither income nor spending.

**Template**:
A saved **Expense** or **Income** that a **User** records again by choosing one or more dates. It keeps a name, **Account**, **Category**, amount and note, and records nothing until it is used.
_Avoid_: Preset, shortcut, favourite

**Statement**:
A file of past movements that a **User** downloads from their bank or e-wallet and imports into one **Account**. Finn reads it in the browser and does not keep it.
_Avoid_: Mutation, export

**Statement row**:
One movement listed in a **Statement**. Importing it records a **Transaction**, or links it to one the **User** already recorded. Finn remembers imported rows, so a later **Statement** that overlaps does not record them twice.
_Avoid_: Mutation, line

**Category**:
A top-level label that groups **Expenses** or **Incomes**. Every **Category** is either an expense **Category** or an income **Category**, never both, and may contain **Subcategories** of the same kind.

**Subcategory**:
A child **Category** nested one level beneath a top-level **Category**. It inherits its parent's kind and cannot have children of its own.
_Avoid_: Child category, nested category

**System category**:
A top-level **Category** that Finn provides to every **User**. It cannot be renamed or deleted, only hidden, though a **User** may add custom **Subcategories** under it.

**Suggested subcategory**:
A **Subcategory** name that Finn offers under a **System category**, such as Fuel under Transport. It does not exist until the **User** adds it, and from then on it is an ordinary **Subcategory**.

**Budget**:
A named spending limit on an expense **Category** or **Subcategory** for a **Period**, set in one currency and carrying forward to future **Periods** until changed or removed. It does not roll over unspent or overspent amounts between **Periods**.
_Avoid_: Spending limit, allowance, envelope

### Schedules

**Subscription**:
A schedule that creates an **Expense** automatically on each due date. Its price is a base price plus tax.

**Salary**:
A schedule that creates an **Income** automatically on each payday. Its amount is take-home pay, so it has no tax. A **User** can record it early once a month, for any amount, in place of that month's **Payday**.

**Payday**:
A date on which a **Salary** pays out. **Debt** installments are grouped by the **Payday** that funds them.

### Obligations

**Debt**:
Money a **User** owes to a **Lender**, repaid either once or monthly over a tenor of installments. An optional label says what it is for. A **Debt** is not an **Account**, and taking one on is not a **Transaction**.
_Avoid_: Loan (as the general term), liability

**Installment**:
One scheduled repayment of a **Debt**, with a due date and an amount. A **Debt** repaid once has a single **Installment**, until a payment for less than its amount splits it into a paid part and an unpaid rest.

**Minimum payment**:
The least a credit card asks for by its due date, as a percent of what is owed then. Only a **Debt** repaid once can have one. Once it is met, the rest is due the next month.
_Avoid_: Minimum due, minimum balance

**Overdue**:
The state of an unpaid **Installment** whose due date has passed.

**Remaining debt**:
What a **User** still owes on a **Debt**: the sum of its unpaid **Installments**, which include any interest and fees.
_Avoid_: Outstanding, balance (for a **Debt**)

**Total balance**:
The total **Balance** of a **User**'s **Accounts**, before any **Debt** is taken off.
_Avoid_: Cash, assets

**Net worth**:
The **Total balance** minus the total **Remaining debt** of their **Debts**.

**Lender**:
The party a **Debt** is owed to: a **Lender preset**, or "Others" for anyone else.

**Lender preset**:
A **Lender** that Finn lists: every bank and e-wallet **Account preset**, Kredivo, Akulaku and Indodana. A paylater run by a bank or e-wallet belongs to that preset, such as GoPayLater to GoPay.
_Avoid_: Institution

### Time

**Period**:
The span of days that Finn treats as one month. It starts on the **User**'s chosen start day and is named after the month it ends in.
_Avoid_: Billing cycle, month (when the start day isn't 1)

### Currency

**Exchange rate**:
A rate shared by all **Users** that converts between IDR and USD, the only two currencies Finn supports. Finn refreshes it daily from a live source.
