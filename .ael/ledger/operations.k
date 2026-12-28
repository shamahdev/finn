import ael
import ael.impl
import ael.ref

# =============================================================================
# Ledger, Budgets, Debts, and Home View Operations
# =============================================================================

ael.Operation(ref.component("application"), "list_accounts") {
    title = "List Accounts with derived Balances"
    statement = "Ensures the User has an active Cash Account and computes each Account's Balance from its Starting balance plus Transaction totals."
    satisfies = [ref.requirement("track_cash_flow_and_balances")]
    preserves = [ref.invariant("derived_account_balances"), ref.invariant("active_cash_account_present"), ref.invariant("per_user_data_isolation")]
}

ael.Operation(ref.component("application"), "remove_account") {
    title = "Archive or delete an Account"
    statement = "Archives an Account when keeping its Transactions, or deletes it while converting cross-Account Transfers into Expenses or Incomes so surviving Balances stay unchanged."
    errors = {
        AccountNotFound = "The Account does not exist or belongs to another User; nothing is modified."
        DefaultCashAccountProtected = "Cannot remove the User's last active Cash Account; nothing is modified."
    }
    satisfies = [ref.requirement("track_cash_flow_and_balances")]
    preserves = [ref.invariant("active_cash_account_present"), ref.invariant("derived_account_balances")]
}

ael.Operation(ref.component("application"), "record_transaction") {
    title = "Record Expense, Income, or Transfer"
    statement = "Validates active Accounts, Category kind, positive amounts, and cross-currency Transfer received amounts, then persists the Transaction and any linked Transfer fee Expense."
    errors = {
        AccountNotFound = "The Account does not exist or belongs to another User; nothing is written."
        InvalidTransaction = "Archived Account, mismatched Category kind, same-Account Transfer, missing cross-currency toAmount, or non-positive amount; nothing is written."
    }
    satisfies = [ref.requirement("track_cash_flow_and_balances")]
    preserves = [ref.invariant("derived_account_balances"), ref.invariant("per_user_data_isolation")]
}

ael.Operation(ref.component("application"), "adjust_balance") {
    title = "Reconcile Account Balance with Adjustment"
    statement = "Computes the delta between the desired Balance and the current derived Balance, recording an Adjustment Transaction rather than overwriting a Balance."
    errors = {
        AccountNotFound = "The Account does not exist or belongs to another User."
        InvalidTransaction = "Archived Account or zero delta; no Adjustment is written."
    }
    satisfies = [ref.requirement("track_cash_flow_and_balances")]
    preserves = [ref.invariant("derived_account_balances")]
}

ael.Operation(ref.component("application"), "set_budget") {
    title = "Set carry-forward Budget"
    statement = "Upserts an effective-from Budget entry on an expense Category or Subcategory for the current or a future Period."
    errors = {
        InvalidBudgetAmount = "Amount is not a positive integer; nothing is written."
        CategoryNotFound = "Category does not exist or belongs to another User."
        BudgetCategoryNotExpense = "Income Categories cannot hold Budgets."
        PastPeriodReadOnly = "effectiveFrom is earlier than the User's current Period; historical Budgets remain unchanged."
    }
    satisfies = [ref.requirement("carry_forward_budgets")]
    preserves = [ref.invariant("past_budget_periods_immutable"), ref.invariant("per_user_data_isolation")]
}

ael.Operation(ref.component("application"), "remove_budget") {
    title = "Remove Budget from a Period onward"
    statement = "Records a null-amount removal entry at effectiveFrom so past Periods keep their history while the current or future Period stops carrying forward."
    errors = {
        CategoryNotFound = "Category does not exist or belongs to another User."
        BudgetCategoryNotExpense = "Income Categories cannot hold Budgets."
        PastPeriodReadOnly = "effectiveFrom is earlier than the User's current Period."
    }
    satisfies = [ref.requirement("carry_forward_budgets")]
    preserves = [ref.invariant("past_budget_periods_immutable")]
}

ael.Operation(ref.component("application"), "add_debt") {
    title = "Create Debt and Installment schedule"
    statement = "Creates a Debt and its Installments without recording an Expense; if disbursedTo is set, records an Income for principal minus admin fee in Loan Disbursement."
    errors = {
        InvalidDebt = "Unknown Lender preset, blank name, invalid principal/tenor/dueDay/installment, archived disbursement Account, or missing FX rate for cross-currency disbursement."
        AccountNotFound = "The disbursement Account does not exist or belongs to another User."
    }
    satisfies = [ref.requirement("track_debts_and_net_worth")]
    preserves = [ref.invariant("debts_excluded_from_cash_flow"), ref.invariant("per_user_data_isolation")]
}

ael.Operation(ref.component("application"), "pay_installment") {
    title = "Pay Debt Installment"
    statement = "Records an Expense in the Debt Payment System category and links it as the Installment's paidBy Transaction; deleting that Expense marks the Installment unpaid again."
    errors = {
        DebtNotFound = "The Installment does not exist or belongs to another User."
        InvalidDebt = "Installment is already paid, Account is archived, or no FX rate exists on or before the payment date."
        AccountNotFound = "The paying Account does not exist or belongs to another User."
    }
    satisfies = [ref.requirement("track_debts_and_net_worth")]
    preserves = [ref.invariant("debts_excluded_from_cash_flow")]
}

ael.Operation(ref.component("application"), "home_view") {
    title = "Build Home overview"
    statement = "Loads every underlying table at most once in parallel and computes Period totals, Account Balances, Budgets, Net worth, and upcoming schedules with the same domain functions as detail screens."
    satisfies = [ref.requirement("fast_consistent_home_view")]
    preserves = [ref.invariant("home_query_budget"), ref.invariant("derived_account_balances")]
}

ael.Operation(ref.component("application"), "set_up_new_user") {
    title = "Provision defaults for a new User"
    statement = "Seeds all System categories, default UserSettings (IDR, Period start day 1), and an active Cash Account when a User is created."
    satisfies = [ref.requirement("track_cash_flow_and_balances")]
    preserves = [ref.invariant("active_cash_account_present")]
}

# =============================================================================
# Code & Verifier Bindings
# =============================================================================

impl.Bind(ref.component("application").operation("list_accounts")) {
    code = [impl.symbol("listAccounts")]
    verified_by = [
        impl.symbol("accounts::derives_each_balance_from_the_starting_balance_and_transactions", file = "src/application/account/manage-accounts.test.ts", purpose = "Checks Starting balance plus Transaction effects derive Balance.")
        impl.symbol("accounts::creates_only_one_cash_account_under_concurrent_listaccounts_calls", file = "src/application/account/manage-accounts.test.ts", purpose = "Verifies concurrent ensureCashAccount calls do not duplicate Cash.")
        impl.symbol("accounts::cannot_change_or_see_another_user_s_account", file = "src/application/account/manage-accounts.test.ts", purpose = "Verifies per-user Account isolation.")
    ]
}

impl.Bind(ref.component("application").operation("remove_account")) {
    code = [impl.symbol("removeAccount")]
    verified_by = [
        impl.symbol("accounts::protects_the_last_active_cash_account_from_removal_or_renaming", file = "src/application/account/manage-accounts.test.ts", purpose = "Blocks deleting or renaming the last active Cash Account.")
        impl.symbol("accounts::archives_an_account_removed_without_its_transactions_and_restores_it", file = "src/application/account/manage-accounts.test.ts", purpose = "Verifies archive and restore flow.")
        impl.symbol("accounts::deletes_an_account_with_its_transactions_and_keeps_other_balances", file = "src/application/account/manage-accounts.test.ts", purpose = "Verifies Transfers convert so other Account Balances do not change.")
    ]
}

impl.Bind(ref.component("application").operation("record_transaction")) {
    code = [impl.symbol("recordTransaction")]
    verified_by = [
        impl.symbol("transactions::moves_both_sides_of_a_cross_currency_transfer_and_charges_its_fee", file = "src/application/transaction/manage-transactions.test.ts", purpose = "Verifies cross-currency Transfer amounts and linked fee Expense.")
        impl.symbol("transactions::refuses_an_archived_account_a_category_of_the_other_kind_and_one_account_twice", file = "src/application/transaction/manage-transactions.test.ts", purpose = "Checks validation failures reject writes.")
    ]
    unverified = [
        impl.Gap { reason = "Tests run against InMemoryRepositories; Drizzle D1 atomicity between Transfer insertion and syncFee is not exercised by unit tests." }
    ]
}

impl.Bind(ref.component("application").operation("adjust_balance")) {
    code = [impl.symbol("adjustBalance")]
    verified_by = [
        impl.symbol("transactions::records_an_adjustment_that_changes_the_balance_but_not_period_totals", file = "src/application/transaction/manage-transactions.test.ts", purpose = "Verifies Adjustment updates Balance without affecting Period income/expense totals.")
    ]
}

impl.Bind(ref.component("application").operation("set_budget")) {
    code = [impl.symbol("setBudget")]
    verified_by = [
        impl.symbol("budgets::carries_forward_from_effectivefrom_preserves_past_periods_and_supports_removal", file = "src/application/budget/manage-budgets.test.ts", purpose = "Verifies carry-forward and past-Period preservation.")
        impl.symbol("budgets::rejects_past_periods_income_categories_and_non_positive_amounts", file = "src/application/budget/manage-budgets.test.ts", purpose = "Verifies PastPeriodReadOnly, BudgetCategoryNotExpense, and InvalidBudgetAmount.")
        impl.symbol("budgets::rolls_up_parent_spend_without_double_counting_totals_and_flags_child_over_allocation", file = "src/application/budget/manage-budgets.test.ts", purpose = "Verifies branch roll-up and non-double-counted total budgeted.")
    ]
}

impl.Bind(ref.component("application").operation("remove_budget")) {
    code = [impl.symbol("removeBudget")]
    verified_by = [
        impl.symbol("budgets::carries_forward_from_effectivefrom_preserves_past_periods_and_supports_removal", file = "src/application/budget/manage-budgets.test.ts", purpose = "Verifies removal entry stops carry-forward while preserving earlier Periods.")
    ]
}

impl.Bind(ref.component("application").operation("add_debt")) {
    code = [impl.symbol("addDebt")]
    verified_by = [
        impl.symbol("debts::records_the_disbursement_as_an_income_and_counts_the_debt_in_net_worth", file = "src/application/debt/manage-debts.test.ts", purpose = "Verifies Debt creation records only optional disbursement Income and reduces Net worth.")
    ]
    unverified = [
        impl.Gap { reason = "If disbursement Income fails after debts.add succeeds in addDebt, no compensating rollback deletes the created Debt." }
    ]
}

impl.Bind(ref.component("application").operation("pay_installment")) {
    code = [impl.symbol("payInstallment")]
    verified_by = [
        impl.symbol("debts::returns_the_remaining_debt_to_its_earlier_value_when_the_payment_is_deleted", file = "src/application/debt/manage-debts.test.ts", purpose = "Verifies Installment payment Expense and unmarking on Expense deletion.")
    ]
    unverified = [
        impl.Gap { reason = "transactions.add and debts.markPaid run as two separate repository calls rather than one D1 db.batch; a failure between them would leave an unlinked Expense." }
    ]
}

impl.Bind(ref.component("application").operation("home_view")) {
    code = [impl.symbol("homeView")]
    verified_by = [
        impl.symbol("home::shows_the_same_figures_as_each_detail_screen", file = "src/application/home/home-view.test.ts", purpose = "Asserts exact statement-count fence (<= 1 read per table) and figure parity with detail screens.")
    ]
}

impl.Bind(ref.component("application").operation("set_up_new_user")) {
    code = [impl.symbol("setUpNewUser")]
    verified_by = [
        impl.symbol("setupnewuser::gives_a_new_user_an_active_cash_account_so_nothing_is_blocked", file = "src/application/user/set-up-new-user.test.ts", purpose = "Checks active Cash Account is created.")
        impl.symbol("setupnewuser::gives_a_new_user_every_system_category", file = "src/application/user/set-up-new-user.test.ts", purpose = "Checks all System categories are seeded.")
        impl.symbol("setupnewuser::gives_a_new_user_idr_and_a_period_that_starts_on_day_1", file = "src/application/user/set-up-new-user.test.ts", purpose = "Checks default IDR and day-1 Period settings.")
    ]
}

impl.Bind(ref.invariant("derived_account_balances")) {
    verified_by = [
        impl.symbol("accounts::derives_each_balance_from_the_starting_balance_and_transactions", file = "src/application/account/manage-accounts.test.ts", purpose = "Verifies Balance equals Starting balance plus Transaction effects.")
    ]
}

impl.Bind(ref.invariant("per_user_data_isolation")) {
    verified_by = [
        impl.symbol("accounts::cannot_change_or_see_another_user_s_account", file = "src/application/account/manage-accounts.test.ts", purpose = "Verifies Account isolation.")
        impl.symbol("categories::cannot_change_another_user_s_category", file = "src/application/category/manage-categories.test.ts", purpose = "Verifies Category isolation.")
    ]
    unverified = [
        impl.Gap { reason = "Cross-user isolation is unit-tested on InMemoryRepositories for Accounts and Categories, not against Drizzle D1 SQL queries for Transactions, Budgets, Debts, Subscriptions, and Salaries." }
    ]
}

impl.Bind(ref.invariant("debts_excluded_from_cash_flow")) {
    verified_by = [
        impl.symbol("debts::records_the_disbursement_as_an_income_and_counts_the_debt_in_net_worth", file = "src/application/debt/manage-debts.test.ts", purpose = "Checks Debt creation does not create an Expense and Net worth reflects Remaining debt.")
    ]
}

impl.Bind(ref.invariant("past_budget_periods_immutable")) {
    verified_by = [
        impl.symbol("budgets::rejects_past_periods_income_categories_and_non_positive_amounts", file = "src/application/budget/manage-budgets.test.ts", purpose = "Checks PastPeriodReadOnly is returned for earlier Periods.")
    ]
}

impl.Bind(ref.invariant("active_cash_account_present")) {
    verified_by = [
        impl.symbol("accounts::protects_the_last_active_cash_account_from_removal_or_renaming", file = "src/application/account/manage-accounts.test.ts", purpose = "Blocks deleting or renaming the last active Cash Account.")
    ]
}

impl.Bind(ref.invariant("home_query_budget")) {
    verified_by = [
        impl.symbol("home::shows_the_same_figures_as_each_detail_screen", file = "src/application/home/home-view.test.ts", purpose = "Asserts exact read counts per repository table.")
    ]
}
