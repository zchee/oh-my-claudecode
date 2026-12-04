import { beforeEach, afterEach } from 'vitest';
import { SESSION_ID_ENV_VARS } from '../../lib/session-id.js';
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
export function isolateSessionEnv() {
    const saved = {};
    beforeEach(() => {
        for (const name of SESSION_ID_ENV_VARS) {
            saved[name] = process.env[name];
            delete process.env[name];
        }
    });
    afterEach(() => {
        for (const name of SESSION_ID_ENV_VARS) {
            const original = saved[name];
            if (original === undefined)
                delete process.env[name];
            else
                process.env[name] = original;
        }
    });
}
//# sourceMappingURL=session-env.js.map