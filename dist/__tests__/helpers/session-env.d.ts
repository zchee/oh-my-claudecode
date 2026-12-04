/**
 * Clear every session-id environment variable for the duration of a suite.
 *
 * Any suite that exercises session-scoped state must call this. `resolveSessionId()`
 * reads the environment, and running `npm test` inside a Claude Code session exports
 * a real session id — without isolation those suites pass in CI and fail locally (or
 * the reverse), because the assertion silently depends on the host that ran it.
 *
 * The variable list is imported rather than restated so a new alias added to
 * `session-id.ts` is isolated here automatically.
 */
export declare function isolateSessionEnv(): void;
//# sourceMappingURL=session-env.d.ts.map