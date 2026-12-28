import ael
import ael.impl
import ael.ref

# =============================================================================
# Daily Cron, Schedule Posting, and Exchange Rate Operations
# =============================================================================

ael.Operation(ref.component("exchange_rate_client"), "fetch_frankfurter_rate") {
    title = "Fetch latest USD/IDR rate from Frankfurter"
    statement = "Requests the latest USD/IDR rate from api.frankfurter.dev with AbortSignal.timeout(FRANKFURTER_TIMEOUT_MS) and validates the response schema."
    errors = {
        ExchangeRateFetchFailed = "Non-2xx status, schema mismatch, network failure, or timeout abort; caller keeps previously stored rates."
    }
    satisfies = [ref.requirement("automated_schedules_and_rates")]
    preserves = [ref.invariant("bounded_external_fx_timeout")]
}

ael.Operation(ref.component("application"), "refresh_exchange_rate") {
    title = "Refresh stored Exchange rate"
    statement = "Fetches the latest USD/IDR rate and stores it once per date; logs and preserves earlier rates if the fetch fails."
    satisfies = [ref.requirement("automated_schedules_and_rates")]
}

ael.Operation(ref.component("application"), "post_due_subscriptions") {
    title = "Post due Subscriptions"
    statement = "Posts Expenses for all due Subscription occurrences up to today with bounded concurrency (CRON_CONCURRENCY = 4) and per-item error isolation."
    satisfies = [ref.requirement("automated_schedules_and_rates")]
    preserves = [ref.invariant("idempotent_schedule_posting")]
}

ael.Operation(ref.component("application"), "post_due_salaries") {
    title = "Post due Salaries"
    statement = "Posts Incomes for all due Salary Paydays up to today (including weekend-to-Friday shifts) with bounded concurrency (CRON_CONCURRENCY = 4) and per-item error isolation."
    satisfies = [ref.requirement("automated_schedules_and_rates")]
    preserves = [ref.invariant("idempotent_schedule_posting")]
}

ael.Operation(ref.component("cron"), "run_daily_jobs") {
    title = "Run daily Cron Trigger"
    statement = "Refreshes the USD/IDR Exchange rate first so the day's postings can convert currencies, then posts due Subscriptions and due Salaries in Asia/Jakarta."
    calls = [
        ref.component("application").operation("refresh_exchange_rate")
        ref.component("application").operation("post_due_subscriptions")
        ref.component("application").operation("post_due_salaries")
    ]
    satisfies = [ref.requirement("automated_schedules_and_rates")]
    preserves = [ref.invariant("idempotent_schedule_posting")]
}

ael.Flow("daily_cron_posting") {
    title = "Daily Cron Trigger pipeline"
    statement = "Refreshes USD/IDR Exchange rates before posting due Subscriptions and Salaries for Asia/Jakarta today."
    mode = "pipeline"
    trigger = ref.component("cron").operation("run_daily_jobs")
    satisfies = [ref.requirement("automated_schedules_and_rates")]
    steps = [
        ael.Step(ref.component("application").operation("refresh_exchange_rate")) {
            action = "Fetch and store today's USD/IDR rate before cross-currency postings run."
        }
        ael.Step(ref.component("application").operation("post_due_subscriptions")) {
            action = "Post due Subscription Expenses with bounded concurrency and per-item error isolation."
        }
        ael.Step(ref.component("application").operation("post_due_salaries")) {
            action = "Post due Salary Incomes with bounded concurrency and per-item error isolation."
        }
    ]
}

# =============================================================================
# Code & Verifier Bindings
# =============================================================================

impl.Bind(ref.component("exchange_rate_client").operation("fetch_frankfurter_rate")) {
    code = [impl.symbol("makeFrankfurterExchangeRateSource")]
    verified_by = [
        impl.symbol("exchange_rates::aborts_stalled_upstream_exchange_rate_fetches_at_the_configured_timeout", file = "src/application/exchange-rate/exchange-rates.test.ts", purpose = "Verifies stalled fetch aborts at configured timeout and fails with ExchangeRateFetchFailed.")
    ]
}

impl.Bind(ref.component("application").operation("refresh_exchange_rate")) {
    code = [impl.symbol("refreshExchangeRate")]
    verified_by = [
        impl.symbol("exchange_rates::stores_the_fetched_rate_once_per_date", file = "src/application/exchange-rate/exchange-rates.test.ts", purpose = "Verifies idempotent storage per date.")
        impl.symbol("exchange_rates::keeps_the_previous_rate_and_logs_the_error_when_a_fetch_fails", file = "src/application/exchange-rate/exchange-rates.test.ts", purpose = "Verifies prior rate survives fetch errors.")
    ]
}

impl.Bind(ref.component("application").operation("post_due_subscriptions")) {
    code = [impl.symbol("postDueSubscriptions")]
    verified_by = [
        impl.symbol("subscriptions::posts_once_when_the_cron_runs_twice_on_one_day", file = "src/application/subscription/manage-subscriptions.test.ts", purpose = "Verifies idempotent posting on same-day reruns.")
        impl.symbol("subscriptions::catches_up_every_due_date_after_three_missed_days", file = "src/application/subscription/manage-subscriptions.test.ts", purpose = "Verifies catch-up across missed days.")
        impl.symbol("subscriptions::converts_a_usd_price_at_the_exchange_rate_in_use_on_each_due_date", file = "src/application/subscription/manage-subscriptions.test.ts", purpose = "Verifies cross-currency conversion uses rate on or before due date.")
    ]
    unverified = [
        impl.Gap { reason = "No unit test injects a per-item failure during postDueSubscriptions to assert that sibling subscriptions still complete." }
    ]
}

impl.Bind(ref.component("application").operation("post_due_salaries")) {
    code = [impl.symbol("postDueSalaries")]
    verified_by = [
        impl.symbol("salaries::posts_a_payday_that_falls_on_a_saturday_on_the_friday_before", file = "src/application/salary/manage-salaries.test.ts", purpose = "Verifies weekend-to-Friday shift posting.")
    ]
    unverified = [
        impl.Gap { reason = "No unit test checks same-day idempotency or per-item error isolation specifically for postDueSalaries." }
    ]
}

impl.Bind(ref.component("cron").operation("run_daily_jobs")) {
    code = [impl.symbol("runDailyJobs")]
    unverified = [
        impl.Gap { reason = "runDailyJobs wires Cloudflare env.DB and is not directly exercised by unit tests." }
    ]
}

impl.Bind(ref.invariant("idempotent_schedule_posting")) {
    verified_by = [
        impl.symbol("subscriptions::posts_once_when_the_cron_runs_twice_on_one_day", file = "src/application/subscription/manage-subscriptions.test.ts", purpose = "Proves same-day rerun does not duplicate Subscription Expenses.")
    ]
    unverified = [
        impl.Gap { reason = "Per-item error isolation under CRON_CONCURRENCY = 4 is not yet directly asserted by a failing-item test." }
    ]
}

impl.Bind(ref.invariant("bounded_external_fx_timeout")) {
    verified_by = [
        impl.symbol("exchange_rates::aborts_stalled_upstream_exchange_rate_fetches_at_the_configured_timeout", file = "src/application/exchange-rate/exchange-rates.test.ts", purpose = "Verifies stalled upstream fetch aborts at configured timeout.")
    ]
}
