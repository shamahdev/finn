import ael
import ael.impl
import ael.ref

# =============================================================================
# Intent: Requirements, Constraints, Invariants
# =============================================================================

ael.Requirement("track_cash_flow_and_balances") {
    title = "Track cash flow and derived balances"
    statement = "Users track Accounts in IDR or USD, record Expenses, Incomes, Transfers, and Adjustments, and inspect derived Account Balances per Period."
}

ael.Requirement("carry_forward_budgets") {
    title = "Carry-forward Period budgets"
    statement = "Users set monthly spending limits on expense Categories or Subcategories that carry forward to future Periods without altering past Periods."
}

ael.Requirement("track_debts_and_net_worth") {
    title = "Track Debts and Net worth"
    statement = "Users track Debts and Installments separately from cash-flow Transactions, pay Installments as Expenses, and view Net worth in IDR."
}

ael.Requirement("automated_schedules_and_rates") {
    title = "Automated daily schedule posting and FX refresh"
    statement = "Finn refreshes the shared USD/IDR Exchange rate daily and posts due Subscriptions and Salaries automatically without duplicating postings."
}

ael.Requirement("browserless_agent_access") {
    title = "Browserless agent onboarding and stateless MCP"
    statement = "AI agents discover Finn via /.well-known/mcp.json and /llms.txt, sign up and verify email through /mcp without a browser, and authenticate with scoped Personal keys."
}

ael.Requirement("fast_consistent_home_view") {
    title = "Consistent, bounded-query Home overview"
    statement = "The Home screen shows the same Period totals, Account Balances, Budgets, and Net worth as detail screens while reading each table at most once."
}

ael.Constraint("single_worker_d1_storage") {
    title = "Single Cloudflare Worker with D1 storage"
    category = "platform"
    statement = "A single Cloudflare Worker serves TanStack Start, /mcp, agent discovery, and the daily Cron Trigger against one Cloudflare D1 SQLite database."
    scope = [ref.component("worker"), ref.component("db"), ref.component("repositories")]
}

ael.Constraint("minor_unit_integer_amounts") {
    title = "Integer minor-unit money amounts"
    category = "policy"
    statement = "All stored and computed money amounts are integers in the currency's minor unit: whole rupiah for IDR and cents for USD."
    scope = [ref.component("domain"), ref.component("db")]
}

ael.Constraint("server_only_effect") {
    title = "Effect runs on the server only"
    category = "platform"
    statement = "Effect layers and use cases run only on the server; browser view models remain plain Solid primitives calling TanStack server functions."
    scope = [ref.component("presentation_ui"), ref.component("presentation_server")]
}

ael.Invariant("derived_account_balances") {
    title = "Account Balances are derived, never stored"
    category = "safety"
    statement = "An Account's Balance is always its Starting balance plus the sum of its Transactions; nothing stores or overwrites a Balance column directly."
    scope = [ref.component("application"), ref.component("repositories")]
}

ael.Invariant("per_user_data_isolation") {
    title = "Per-user financial data isolation"
    category = "security"
    statement = "Every financial read and write scopes queries and mutations by the authenticated User's ID so one User cannot see or modify another User's records."
    scope = [ref.component("application"), ref.component("presentation_server"), ref.component("mcp")]
}

ael.Invariant("personal_key_no_session_escalation") {
    title = "Personal keys never act as browser sessions"
    category = "security"
    statement = "Personal keys have enableSessionForAPIKeys set to false and enforce read/write scopes on every request, so a key cannot reach auth or key-management endpoints and a read-only key cannot mutate data."
    scope = [ref.component("auth"), ref.component("presentation_server"), ref.component("mcp")]
}

ael.Invariant("debts_excluded_from_cash_flow") {
    title = "Debts are not Accounts or Transactions"
    category = "safety"
    statement = "Creating a Debt never records a spending Transaction; only paying an Installment records an Expense in Debt Payment, and optional loan disbursement records an Income."
    scope = [ref.component("application")]
}

ael.Invariant("past_budget_periods_immutable") {
    title = "Past Budget Periods are read-only"
    category = "safety"
    statement = "Setting or removing a Budget rejects any effectiveFrom Period earlier than the User's current Period, preserving historical budget status."
    scope = [ref.component("application")]
}

ael.Invariant("active_cash_account_present") {
    title = "Every User keeps an active Cash Account"
    category = "safety"
    statement = "Every User has at least one active Cash Account, and the last active Cash Account cannot be archived, deleted, or renamed away from the cash preset."
    scope = [ref.component("application")]
}

ael.Invariant("idempotent_schedule_posting") {
    title = "Scheduled postings are idempotent and isolated"
    category = "safety"
    statement = "Re-running daily Subscription or Salary posting on the same day never creates duplicate Transactions, and a failure on one schedule does not abort the batch."
    scope = [ref.component("application"), ref.component("cron")]
}

ael.Invariant("home_query_budget") {
    title = "Home view reads each table at most once"
    category = "safety"
    statement = "The Home loader fetches each underlying table at most once in parallel and never queries D1 inside a loop over rows."
    scope = [ref.component("application")]
}

ael.Invariant("bounded_external_fx_timeout") {
    title = "External FX fetches abort on timeout"
    category = "safety"
    statement = "Upstream Frankfurter HTTP requests pass an explicit AbortSignal.timeout so stalled network calls cannot hang Worker execution."
    scope = [ref.component("exchange_rate_client")]
}

# =============================================================================
# Reasoning: Decisions & Assumptions (from ADRs 0001-0007 and Rat Stack practices)
# =============================================================================

ael.Decision("adr_0001_debts_separate_from_cash_flow") {
    title = "ADR 0001: Debts are separate from Accounts and Transactions"
    statement = "A Debt is modeled separately from Accounts and Transactions; only Installment payments record cash-flow Expenses."
    rationale = "Finn tracks cash flow per Period, and counting a paylater purchase on the purchase date misstates that month's spending."
    motivated_by = [ref.requirement("track_debts_and_net_worth")]
    governs = [ref.component("domain"), ref.component("application")]
    rejected_alternatives = {
        debt_as_liability_account = "Standard double-entry would count the full credit purchase in the purchase month and treat repayments as Transfers."
    }
}

ael.Decision("adr_0002_derived_balances") {
    title = "ADR 0002: Balances are derived, never stored"
    statement = "Account Balances are computed from Starting balance plus Transactions, with explicit Adjustment Transactions for reconciliation."
    rationale = "A stored, editable Balance hides why the number changed and allows drift from the Transaction history."
    motivated_by = [ref.requirement("track_cash_flow_and_balances")]
    governs = [ref.component("application"), ref.component("repositories")]
    rejected_alternatives = {
        stored_editable_balance = "Simpler to read, but hides balance changes and lets stored values drift from Transactions."
    }
}

ael.Decision("adr_0003_stateless_browserless_mcp") {
    title = "ADR 0003: Browserless onboarding and stateless MCP"
    statement = "MCP exposes rate-limited register, verify_email, and login tools without a browser and runs statelessly via createMcpHandler with per-request Personal keys."
    rationale = "Agents must onboard without browser redirects, and Durable Object session binding (McpAgent) is deprecated."
    motivated_by = [ref.requirement("browserless_agent_access")]
    governs = [ref.component("mcp"), ref.component("auth")]
    rejected_alternatives = {
        mcp_oauth_dcr = "Sends the User to a browser, breaking agent-only onboarding."
        mcp_agent_durable_object = "McpAgent is deprecated in agents 0.34 and MCP draft 2026-07-28 removes sessions."
        personal_key_tool_argument = "Leaks the secret Personal key into every tool call log."
    }
}

ael.Decision("adr_0004_single_worker_server_only_effect") {
    title = "ADR 0004: Single Worker and server-only Effect"
    statement = "One Cloudflare Worker hosts the web app, /mcp, and Cron Trigger, while Effect runs strictly on the server."
    rationale = "Keeping Effect off the browser avoids extra client bundle size and a second runtime for Solid view models."
    motivated_by = [ref.constraint("single_worker_d1_storage"), ref.constraint("server_only_effect")]
    governs = [ref.component("worker"), ref.component("presentation_ui"), ref.component("presentation_server")]
    rejected_alternatives = {
        effect_sql_pg_and_client_effect = "Better Auth would need a separate schema setup, and client Effect adds bundle size for simple view state."
    }
}

ael.Decision("adr_0005_integer_minor_units") {
    title = "ADR 0005: Amounts are integer minor units"
    statement = "All money amounts are stored and computed as integers (1 rupiah for IDR, 1 cent for USD) and converted only at UI or MCP boundaries."
    rationale = "JavaScript floats drift on decimal sums, whereas integers are exact up to 2^53 without a decimal library."
    motivated_by = [ref.constraint("minor_unit_integer_amounts")]
    governs = [ref.component("domain"), ref.component("db")]
    rejected_alternatives = {
        floating_point_numbers = "Float arithmetic drifts (0.1 + 0.2 !== 0.3)."
        decimal_library = "Forces every calculation through a library when two fixed-precision currencies do not need it."
    }
}

ael.Decision("adr_0006_carry_forward_branch_budgets") {
    title = "ADR 0006: Carry-forward budgets with independent branch limits"
    statement = "Budgets are effective-from Period entries that carry forward until changed or removed; parent Categories and Subcategories can both hold limits without double-counting totals."
    rationale = "Preserves historical Periods while avoiding monthly re-entry and allowing both a branch cap and a tighter child cap."
    motivated_by = [ref.requirement("carry_forward_budgets")]
    governs = [ref.component("domain"), ref.component("application")]
    rejected_alternatives = {
        single_mutable_limit = "Changing a limit rewrites every past Period's budget status."
        manual_per_period_rows = "Forces Users to recreate or copy Budgets every Period."
        leaf_only_budgets = "Cannot express a parent branch cap together with a tighter Subcategory limit."
    }
}

ael.Decision("adr_0007_cloudflare_d1_storage") {
    title = "ADR 0007: Cloudflare D1 for storage"
    statement = "Finn stores all Better Auth and application data in one Cloudflare D1 SQLite database using Drizzle ORM and db.batch for multi-write atomicity."
    rationale = "Keeps Worker, Cron, rate limiter, and database in one Cloudflare account and enables one-click self-hosting without external Postgres setup."
    motivated_by = [ref.constraint("single_worker_d1_storage")]
    governs = [ref.component("db"), ref.component("repositories")]
    rejected_alternatives = {
        neon_postgres_hyperdrive = "Requires self-hosters to manage a separate Neon project, Hyperdrive config, and external migrations."
        per_user_durable_object_sqlite = "Better Auth global tables and shared exchange_rate still require a global database, adding a second store."
    }
}

ael.Assumption("d1_batch_atomic_multi_writes") {
    title = "D1 db.batch commits multi-statement writes atomically"
    statement = "Multi-table writes such as inserting a Debt with its Installments rely on Cloudflare D1 db.batch executing as an atomic SQLite transaction."
    if_broken = "A partial failure could leave a Debt without its Installments or leave a Transfer out of sync with its fee Expense."
}

ael.Assumption("jakarta_timezone_for_cron") {
    title = "Daily schedules evaluate due dates in Asia/Jakarta"
    statement = "The daily Cron Trigger computes today in Asia/Jakarta, assuming Users expect Indonesian calendar dates for Subscriptions and Salaries."
    if_broken = "Users in other time zones could see scheduled postings arrive a day early or late."
}

# =============================================================================
# Architecture: Interfaces, Components, States
# =============================================================================

ael.Interface("mcp_http") {
    title = "Stateless MCP Streamable HTTP"
    statement = "POST/GET /mcp endpoint speaking Streamable HTTP with x-api-key or Bearer finn_ authentication."
    mechanism = "wire"
}

ael.Interface("agent_discovery") {
    title = "Agent Front Door Discovery"
    statement = "GET/HEAD /.well-known/mcp.json and /llms.txt documents describing /mcp tools and auth."
    mechanism = "api"
}

ael.Component("domain") {
    title = "Domain"
    statement = "Pure domain types, integer minor-unit money math, period rules, debt schedules, budget summaries, and net worth calculations."
    forbids = [
        ael.Forbid(ref.component("application")) {
            reason = "Domain logic stays pure and free of application orchestration or port dependencies."
        }
        ael.Forbid(ref.component("infrastructure")) {
            reason = "Domain logic stays pure and independent of Cloudflare D1, HTTP, or auth adapters."
        }
        ael.Forbid(ref.component("presentation")) {
            reason = "Domain logic must not depend on Solid UI or TanStack server functions."
        }
        ael.Forbid(ref.component("routes")) {
            reason = "Domain logic must not depend on route handlers."
        }
        ael.Forbid(ref.component("worker")) {
            reason = "Domain logic must not depend on the Worker entry point."
        }
    ]
}

ael.Component("application") {
    title = "Application"
    statement = "Effect use cases and repository or external-source ports for accounts, transactions, budgets, debts, schedules, settings, and home views."
    uses = [
        ael.Use(ref.component("domain")) { purpose = "Domain types, validation errors, and pure calculations" }
    ]
    forbids = [
        ael.Forbid(ref.component("infrastructure")) {
            reason = "Use cases depend only on Effect port tags, never on concrete D1, Resend, or Frankfurter adapters."
        }
        ael.Forbid(ref.component("presentation")) {
            reason = "Use cases are transport-independent and must not depend on UI or server functions."
        }
        ael.Forbid(ref.component("routes")) {
            reason = "Use cases must not depend on TanStack Start routes."
        }
        ael.Forbid(ref.component("worker")) {
            reason = "Use cases must not depend on the Worker entry point."
        }
    ]
}

ael.Component("infrastructure") {
    title = "Infrastructure"
    statement = "Concrete Cloudflare Workers adapters for D1 persistence, Better Auth, Resend email, Frankfurter rates, stateless MCP, and daily cron jobs."
}

ael.Component("db") {
    parent = ref.component("infrastructure")
    title = "Database Schema"
    statement = "Drizzle SQLite schema and Cloudflare D1 database factory shared by Better Auth and application repositories."
    forbids = [
        ael.Forbid(ref.component("application")) {
            reason = "Schema definitions stay leaf-level beneath repositories and auth."
        }
        ael.Forbid(ref.component("presentation")) {
            reason = "Schema definitions must not depend on presentation code."
        }
    ]
}

ael.Component("repositories") {
    parent = ref.component("infrastructure")
    title = "Repositories"
    statement = "Drizzle D1 implementations of all application repository ports, plus an in-memory test double."
    uses = [
        ael.Use(ref.component("domain")) { purpose = "Domain entities and branded IDs" }
        ael.Use(ref.component("application")) { purpose = "Repository port service tags" }
        ael.Use(ref.component("db")) { purpose = "Drizzle D1 client and table schema" }
    ]
}

ael.Component("exchange_rate_client") {
    parent = ref.component("infrastructure")
    title = "Frankfurter Exchange Rate Client"
    statement = "Fetches latest USD/IDR rates from Frankfurter with an explicit abort timeout."
    uses = [
        ael.Use(ref.component("domain")) { purpose = "ExchangeRateFetchFailed error and IsoDate schema" }
        ael.Use(ref.component("application")) { purpose = "ExchangeRateSource port tag" }
    ]
}

ael.Component("email") {
    parent = ref.component("infrastructure")
    title = "Email Delivery"
    statement = "Sends 6-digit verification and sign-in OTP codes through Resend."
}

ael.Component("auth") {
    parent = ref.component("infrastructure")
    title = "Authentication"
    statement = "Better Auth setup for email/password with OTP verification, Google OAuth, passkeys, and Personal keys, plus new-user provisioning."
    uses = [
        ael.Use(ref.component("domain")) { purpose = "UserId branding" }
        ael.Use(ref.component("application")) { purpose = "New-user setup hook" }
        ael.Use(ref.component("db")) { purpose = "Shared Drizzle D1 tables" }
        ael.Use(ref.component("repositories")) { purpose = "Drizzle layer for new-user setup" }
        ael.Use(ref.component("email")) { purpose = "OTP code delivery" }
    ]
}

ael.Component("mcp") {
    parent = ref.component("infrastructure")
    title = "MCP Server & Agent Discovery"
    statement = "Stateless Streamable HTTP MCP server at /mcp with browserless onboarding and Personal key auth, plus /.well-known/mcp.json and /llms.txt."
    implements = [ref.interface("mcp_http"), ref.interface("agent_discovery")]
    uses = [
        ael.Use(ref.component("domain")) { purpose = "Domain IDs, currency conversion, and presets" }
        ael.Use(ref.component("application")) { purpose = "Financial use cases exposed as MCP tools" }
        ael.Use(ref.component("auth")) { purpose = "Browserless registration, OTP verification, login, and Personal key verification" }
        ael.Use(ref.component("presentation_server")) { purpose = "Shared Effect runner against D1" }
    ]
}

ael.Component("cron") {
    parent = ref.component("infrastructure")
    title = "Daily Cron Jobs"
    statement = "Scheduled Cloudflare Worker task that refreshes the USD/IDR rate first and then posts due Subscriptions and Salaries."
    uses = [
        ael.Use(ref.component("domain")) { purpose = "Jakarta date helper" }
        ael.Use(ref.component("application")) { purpose = "Exchange rate refresh and due schedule posting use cases" }
        ael.Use(ref.component("db")) { purpose = "D1 client creation" }
        ael.Use(ref.component("repositories")) { purpose = "Drizzle repository layer" }
        ael.Use(ref.component("exchange_rate_client")) { purpose = "Frankfurter rate source layer" }
    ]
}

ael.Component("presentation") {
    title = "Presentation"
    statement = "Server-side request helpers, TanStack server functions, Solid view models, and UI components."
}

ael.Component("presentation_server") {
    parent = ref.component("presentation")
    title = "Presentation Server Runtime"
    statement = "Resolves authenticated User identity from session cookies or Personal keys and runs Effect use cases against D1."
    uses = [
        ael.Use(ref.component("domain")) { purpose = "UserId type" }
        ael.Use(ref.component("auth")) { purpose = "Session and Personal key verification" }
        ael.Use(ref.component("db")) { purpose = "D1 client creation" }
        ael.Use(ref.component("repositories")) { purpose = "Drizzle repository layer" }
        ael.Use(ref.component("exchange_rate_client")) { purpose = "Frankfurter rate source layer" }
    ]
}

ael.Component("presentation_ui") {
    parent = ref.component("presentation")
    title = "Web UI & Server Functions"
    statement = "SolidJS components, client view models, and TanStack Start server functions for all Finn features."
    uses = [
        ael.Use(ref.component("domain")) { purpose = "Domain types, formatting, and pure UI helpers" }
        ael.Use(ref.component("application")) { purpose = "Use cases called inside server functions" }
        ael.Use(ref.component("auth")) { purpose = "Auth server functions, passkeys, and Personal key management" }
        ael.Use(ref.component("presentation_server")) { purpose = "Request auth and Effect execution" }
    ]
}

ael.Component("routes") {
    title = "Routes"
    statement = "TanStack Start file-based routes for authenticated app pages, auth flows, and Better Auth HTTP endpoints."
    uses = [
        ael.Use(ref.component("domain")) { purpose = "Domain types and currency formatting" }
        ael.Use(ref.component("auth")) { purpose = "Better Auth HTTP handler at /api/auth/*" }
        ael.Use(ref.component("presentation_ui")) { purpose = "Feature view models, server functions, and UI components" }
    ]
}

ael.Component("worker") {
    title = "Worker Entry Point"
    statement = "Single Cloudflare Worker handler dispatching agent discovery, /mcp, TanStack Start HTTP requests, and daily Cron Triggers."
    uses = [
        ael.Use(ref.component("mcp")) {
            purpose = "Agent discovery documents and /mcp handler"
            via = [ref.interface("mcp_http"), ref.interface("agent_discovery")]
        }
        ael.Use(ref.component("cron")) { purpose = "Daily scheduled job execution" }
    ]
}

# --- Core States ---

ael.State(ref.component("repositories"), "financial_ledger") {
    title = "Financial Ledger Tables"
    statement = "User-scoped Accounts, Categories, Transactions, Budgets, Debts, Installments, Subscriptions, Salaries, and UserSettings stored in Cloudflare D1."
    form = "store"
    access = "shared_write"
    persistence = "replicated"
    preserves = [ref.invariant("derived_account_balances"), ref.invariant("per_user_data_isolation")]
}

ael.State(ref.component("repositories"), "exchange_rates") {
    title = "Shared Exchange Rate Table"
    statement = "Global daily USD/IDR Exchange rate history shared across all Users in Cloudflare D1."
    form = "store"
    access = "shared_write"
    persistence = "replicated"
}

# =============================================================================
# Ownership Bindings
# =============================================================================

impl.Bind(ref.component("domain")) {
    owns = [impl.glob("src/domain/**")]
}

impl.Bind(ref.component("application")) {
    owns = [impl.glob("src/application/**")]
}

impl.Bind(ref.component("db")) {
    owns = [impl.glob("src/infrastructure/db/**")]
}

impl.Bind(ref.component("repositories")) {
    owns = [impl.glob("src/infrastructure/repositories/**")]
}

impl.Bind(ref.component("exchange_rate_client")) {
    owns = [impl.glob("src/infrastructure/exchange-rate/**")]
}

impl.Bind(ref.component("email")) {
    owns = [impl.glob("src/infrastructure/email/**")]
}

impl.Bind(ref.component("auth")) {
    owns = [impl.glob("src/infrastructure/auth/**")]
}

impl.Bind(ref.component("mcp")) {
    owns = [impl.glob("src/infrastructure/mcp/**")]
}

impl.Bind(ref.component("cron")) {
    owns = [impl.glob("src/infrastructure/cron/**")]
}

impl.Bind(ref.component("presentation_server")) {
    owns = [impl.glob("src/presentation/server/**")]
}

impl.Bind(ref.component("presentation_ui")) {
    owns = [
        impl.glob("src/presentation/accounts/**")
        impl.glob("src/presentation/actions/**")
        impl.glob("src/presentation/auth/**")
        impl.glob("src/presentation/bills/**")
        impl.glob("src/presentation/budgets/**")
        impl.glob("src/presentation/categories/**")
        impl.glob("src/presentation/components/**")
        impl.glob("src/presentation/debts/**")
        impl.glob("src/presentation/home/**")
        impl.glob("src/presentation/salaries/**")
        impl.glob("src/presentation/settings/**")
        impl.glob("src/presentation/statements/**")
        impl.glob("src/presentation/subscriptions/**")
        impl.glob("src/presentation/transactions/**")
    ]
}

impl.Bind(ref.component("routes")) {
    owns = [
        impl.glob("src/routes/**")
        impl.glob("src/router.tsx")
    ]
}

impl.Bind(ref.component("worker")) {
    owns = [impl.glob("src/server.ts")]
}
