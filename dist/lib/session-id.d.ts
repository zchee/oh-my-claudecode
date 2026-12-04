/**
 * Session-id resolution for multi-repo workspaces (Wave A).
 *
 * Three callers consume this:
 *  - CLI commands (autopilot, ralph, ultragoal, etc.) running in a
 *    shell where the only signal is the environment.
 *  - MCP tools, whose server process inherits the host's session env at spawn
 *    time and receives no hook payload.
 *  - Hooks (session-start, post-tool-use-failure, etc.) running with a
 *    `data.session_id` payload from Claude Code.
 *
 * The environment signal is a priority-ordered list of variable names, not a
 * single name — see SESSION_ID_ENV_VARS below.
 *
 * Precedence is INTENTIONALLY asymmetric:
 *  - In CLI contexts the env var is authoritative — the user controls it
 *    explicitly per-shell, and a stale payload from a previous run must not
 *    override the active terminal's intent.
 *  - In hook contexts the payload is authoritative — Claude Code is the
 *    source of truth for the current session, and the env var may belong to
 *    a different shell.
 *
 * Skill docs (Wave C) must document this asymmetry verbatim.
 */
export type SessionIdContext = 'cli' | 'hook';
export interface ResolveSessionIdInput {
    context: SessionIdContext;
    hookPayload?: {
        session_id?: string;
    } | null;
}
/**
 * Session-id environment variables, consulted in priority order.
 *
 * `OMC_SESSION_ID` stays first: it is the user-controlled override and must win
 * over anything the host exports. `CLAUDE_CODE_SESSION_ID` is the variable
 * Claude Code actually exports to child processes and MCP servers; the last two
 * are compatibility aliases for hosts that used the older names.
 *
 * This list is the single source of truth for session-id env names. Anything
 * that needs to resolve a session from the environment must call
 * `resolveSessionId()` rather than reading `process.env` directly.
 */
export declare const SESSION_ID_ENV_VARS: readonly ["OMC_SESSION_ID", "CLAUDE_CODE_SESSION_ID", "CLAUDE_SESSION_ID", "CLAUDECODE_SESSION_ID"];
/**
 * Resolve the active session id given the caller's context. Returns undefined
 * when neither source supplies a value (back-compat legacy mode — caller
 * should fall back to global state path).
 */
export declare function resolveSessionId(input: ResolveSessionIdInput): string | undefined;
//# sourceMappingURL=session-id.d.ts.map