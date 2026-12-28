import ael
import ael.impl
import ael.ref

# =============================================================================
# Authentication, Personal Keys, MCP, and Agent Discovery Operations
# =============================================================================

ael.Operation(ref.component("auth"), "create_auth") {
    title = "Create cached Better Auth instance"
    statement = "Configures Better Auth on D1 with email OTP verification, optional Google OAuth, passkeys, Personal keys (finn_ prefix, enableSessionForAPIKeys: false), and the new-user setup hook."
    satisfies = [ref.requirement("browserless_agent_access")]
    preserves = [ref.invariant("personal_key_no_session_escalation")]
}

ael.Operation(ref.component("presentation_server"), "require_user_id") {
    title = "Resolve authenticated User from session or Personal key"
    statement = "Authenticates a server function request via verified browser session cookie or Personal key (x-api-key or Bearer finn_) and checks the required read/write scope."
    errors = {
        NotSignedIn = "No verified session cookie is present."
        KeyRefused = "Personal key is unknown, revoked, expired, or lacks the required read/write permission."
    }
    satisfies = [ref.requirement("browserless_agent_access")]
    preserves = [ref.invariant("per_user_data_isolation"), ref.invariant("personal_key_no_session_escalation")]
}

ael.Operation(ref.component("mcp"), "serve_mcp") {
    interface = ref.interface("mcp_http")
    title = "Serve stateless MCP endpoint"
    statement = "Creates a fresh McpServer per request on /mcp, rate-limits unauthenticated register/verify_email/login by IP, and authenticates financial tools via Personal key read/write scopes."
    satisfies = [ref.requirement("browserless_agent_access")]
    preserves = [ref.invariant("per_user_data_isolation"), ref.invariant("personal_key_no_session_escalation")]
}

ael.Operation(ref.component("mcp"), "serve_agent_discovery") {
    interface = ref.interface("agent_discovery")
    title = "Serve agent discovery documents"
    statement = "Serves /.well-known/mcp.json and /llms.txt for GET/HEAD requests describing /mcp, Personal key headers, and browserless onboarding tools."
    satisfies = [ref.requirement("browserless_agent_access")]
}

# =============================================================================
# Code & Verifier Bindings
# =============================================================================

impl.Bind(ref.component("auth").operation("create_auth")) {
    code = [impl.symbol("createAuth")]
    unverified = [
        impl.Gap { reason = "Better Auth configuration (enableSessionForAPIKeys: false, rate limits, OTP length) is not directly covered by unit tests." }
    ]
}

impl.Bind(ref.component("presentation_server").operation("require_user_id")) {
    code = [impl.symbol("requireUserId")]
    unverified = [
        impl.Gap { reason = "Session vs Personal key scope enforcement in requireUserId has no unit test." }
    ]
}

impl.Bind(ref.component("mcp").operation("serve_mcp")) {
    code = [impl.symbol("serveMcp")]
    unverified = [
        impl.Gap { reason = "MCP tool handlers, AUTH_LIMITER rate limiting, and read-only Personal key rejection are not covered by unit tests." }
    ]
}

impl.Bind(ref.component("mcp").operation("serve_agent_discovery")) {
    code = [impl.symbol("serveAgentDiscovery")]
    verified_by = [
        impl.symbol("agent_discovery::serves_well_known_mcp_json_with_the_stateless_mcp_endpoint", file = "src/infrastructure/mcp/discovery.test.ts", purpose = "Checks /.well-known/mcp.json metadata and auth description.")
        impl.symbol("agent_discovery::serves_llms_txt_as_markdown_with_mcp_connection_instructions", file = "src/infrastructure/mcp/discovery.test.ts", purpose = "Checks /llms.txt markdown instructions.")
        impl.symbol("agent_discovery::ignores_non_discovery_paths_and_post_requests", file = "src/infrastructure/mcp/discovery.test.ts", purpose = "Checks other paths and methods fall through.")
    ]
}

impl.Bind(ref.invariant("personal_key_no_session_escalation")) {
    unverified = [
        impl.Gap { reason = "Enforced in createAuth (enableSessionForAPIKeys: false), requireUserId, and serveMcp, but no automated test asserts that a Personal key is rejected on auth endpoints or that a read-only key is rejected on write tools." }
    ]
}
