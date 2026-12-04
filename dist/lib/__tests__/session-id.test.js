import { describe, it, expect } from 'vitest';
import { resolveSessionId } from '../session-id.js';
import { validateSessionId } from '../worktree-paths.js';
import { isolateSessionEnv } from '../../__tests__/helpers/session-env.js';
// These tests assert what happens when a given var is present or absent, so a
// value inherited from the surrounding shell would silently rewrite the outcome.
isolateSessionEnv();
describe('resolveSessionId', () => {
    describe('context = cli', () => {
        it('returns env when only env is set', () => {
            process.env.OMC_SESSION_ID = 'env-sid';
            expect(resolveSessionId({ context: 'cli' })).toBe('env-sid');
        });
        it('returns payload when only payload is set', () => {
            expect(resolveSessionId({ context: 'cli', hookPayload: { session_id: 'payload-sid' } })).toBe('payload-sid');
        });
        it('env WINS over payload in CLI context (intentional asymmetry)', () => {
            process.env.OMC_SESSION_ID = 'env-sid';
            expect(resolveSessionId({ context: 'cli', hookPayload: { session_id: 'payload-sid' } })).toBe('env-sid');
        });
        it('returns undefined when neither source provides a value', () => {
            expect(resolveSessionId({ context: 'cli' })).toBeUndefined();
        });
    });
    describe('context = hook', () => {
        it('returns payload when only payload is set', () => {
            expect(resolveSessionId({ context: 'hook', hookPayload: { session_id: 'payload-sid' } })).toBe('payload-sid');
        });
        it('returns env when only env is set', () => {
            process.env.OMC_SESSION_ID = 'env-sid';
            expect(resolveSessionId({ context: 'hook' })).toBe('env-sid');
        });
        it('payload WINS over env in hook context (intentional asymmetry)', () => {
            process.env.OMC_SESSION_ID = 'env-sid';
            expect(resolveSessionId({ context: 'hook', hookPayload: { session_id: 'payload-sid' } })).toBe('payload-sid');
        });
        it('payload WINS over a host-exported session id too', () => {
            process.env.CLAUDE_CODE_SESSION_ID = 'host-sid';
            expect(resolveSessionId({ context: 'hook', hookPayload: { session_id: 'payload-sid' } })).toBe('payload-sid');
        });
        it('returns undefined when neither source provides a value', () => {
            expect(resolveSessionId({ context: 'hook' })).toBeUndefined();
        });
    });
    describe('env var aliases', () => {
        it('reads CLAUDE_CODE_SESSION_ID, the variable Claude Code actually exports', () => {
            process.env.CLAUDE_CODE_SESSION_ID = 'host-sid';
            expect(resolveSessionId({ context: 'cli' })).toBe('host-sid');
        });
        it('reads the CLAUDE_SESSION_ID compatibility alias', () => {
            process.env.CLAUDE_SESSION_ID = 'legacy-sid';
            expect(resolveSessionId({ context: 'cli' })).toBe('legacy-sid');
        });
        it('reads the CLAUDECODE_SESSION_ID compatibility alias', () => {
            process.env.CLAUDECODE_SESSION_ID = 'older-sid';
            expect(resolveSessionId({ context: 'cli' })).toBe('older-sid');
        });
        it('OMC_SESSION_ID overrides the host-exported value', () => {
            process.env.OMC_SESSION_ID = 'user-sid';
            process.env.CLAUDE_CODE_SESSION_ID = 'host-sid';
            expect(resolveSessionId({ context: 'cli' })).toBe('user-sid');
        });
        it('prefers CLAUDE_CODE_SESSION_ID over the older aliases', () => {
            process.env.CLAUDE_CODE_SESSION_ID = 'host-sid';
            process.env.CLAUDE_SESSION_ID = 'legacy-sid';
            process.env.CLAUDECODE_SESSION_ID = 'older-sid';
            expect(resolveSessionId({ context: 'cli' })).toBe('host-sid');
        });
        it('prefers CLAUDE_SESSION_ID over CLAUDECODE_SESSION_ID', () => {
            process.env.CLAUDE_SESSION_ID = 'legacy-sid';
            process.env.CLAUDECODE_SESSION_ID = 'older-sid';
            expect(resolveSessionId({ context: 'cli' })).toBe('legacy-sid');
        });
        it('returns undefined when every alias is unset (legacy back-compat)', () => {
            expect(resolveSessionId({ context: 'cli' })).toBeUndefined();
        });
    });
    describe('invalid env candidates', () => {
        it('skips a blank higher-priority var and uses the next valid one', () => {
            process.env.OMC_SESSION_ID = '   ';
            process.env.CLAUDE_CODE_SESSION_ID = 'host-sid';
            expect(resolveSessionId({ context: 'cli' })).toBe('host-sid');
        });
        it('skips a path-traversal candidate rather than letting it block the fallback', () => {
            process.env.OMC_SESSION_ID = '../../etc/passwd';
            process.env.CLAUDE_CODE_SESSION_ID = 'host-sid';
            expect(resolveSessionId({ context: 'cli' })).toBe('host-sid');
        });
        it('skips an overlong candidate', () => {
            process.env.OMC_SESSION_ID = 'a'.repeat(257);
            process.env.CLAUDE_CODE_SESSION_ID = 'host-sid';
            expect(resolveSessionId({ context: 'cli' })).toBe('host-sid');
        });
        it('accepts a candidate at the 256-character boundary', () => {
            const maxLength = 'a'.repeat(256);
            process.env.OMC_SESSION_ID = maxLength;
            expect(resolveSessionId({ context: 'cli' })).toBe(maxLength);
        });
        it('returns undefined without throwing when every candidate is invalid', () => {
            process.env.OMC_SESSION_ID = '../evil';
            process.env.CLAUDE_CODE_SESSION_ID = 'has/slash';
            process.env.CLAUDE_SESSION_ID = '-leading-hyphen';
            process.env.CLAUDECODE_SESSION_ID = 'a'.repeat(300);
            expect(() => resolveSessionId({ context: 'cli' })).not.toThrow();
            expect(resolveSessionId({ context: 'cli' })).toBeUndefined();
        });
        it('falls back to the payload when the env candidates are all invalid', () => {
            process.env.OMC_SESSION_ID = '../evil';
            expect(resolveSessionId({ context: 'cli', hookPayload: { session_id: 'payload-sid' } })).toBe('payload-sid');
        });
    });
    /**
     * Safety invariant. Callers such as `state_write` feed the resolved id
     * straight into `validateSessionId()`, which throws on rejection. If the
     * resolver ever accepts something the validator rejects, an environment that
     * merely *has* a session var would start throwing on every state write.
     */
    describe('resolver/validator parity', () => {
        const candidates = [
            'd819e0fd-5a2e-4f2d-b2a9-97304c977e1b',
            'simple',
            'with_underscores',
            'with-hyphens',
            'MiXedCase123',
            'a',
            'a'.repeat(256),
            'a'.repeat(257),
            '../evil',
            'has/slash',
            'has\\backslash',
            '-leading-hyphen',
            '_leading-underscore',
            '',
            '   ',
            'has space',
            'has.dot',
        ];
        it.each(candidates)('anything resolved from %j is accepted by validateSessionId', (candidate) => {
            process.env.OMC_SESSION_ID = candidate;
            const resolved = resolveSessionId({ context: 'cli' });
            if (resolved === undefined)
                return;
            expect(() => validateSessionId(resolved)).not.toThrow();
        });
    });
    describe('input normalization', () => {
        it('ignores empty-string env', () => {
            process.env.OMC_SESSION_ID = '   ';
            expect(resolveSessionId({ context: 'cli', hookPayload: { session_id: 'payload-sid' } })).toBe('payload-sid');
        });
        it('ignores empty-string payload', () => {
            expect(resolveSessionId({ context: 'hook', hookPayload: { session_id: '' } })).toBeUndefined();
        });
        it('ignores null payload', () => {
            expect(resolveSessionId({ context: 'hook', hookPayload: null })).toBeUndefined();
        });
        it('trims whitespace from values', () => {
            process.env.OMC_SESSION_ID = '  env-sid  ';
            expect(resolveSessionId({ context: 'cli' })).toBe('env-sid');
        });
        it('trims whitespace from host-exported values', () => {
            process.env.CLAUDE_CODE_SESSION_ID = '  host-sid  ';
            expect(resolveSessionId({ context: 'cli' })).toBe('host-sid');
        });
    });
});
//# sourceMappingURL=session-id.test.js.map