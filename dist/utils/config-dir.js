/**
 * Claude Code Configuration Directory Resolution
 *
 * Resolves the active Claude Code configuration directory, honouring
 * CLAUDE_CONFIG_DIR (absolute path, or ~-prefixed) with fallback to
 * ~/.claude.  Trailing separators are stripped; filesystem roots are
 * preserved.
 *
 * Multi-surface mirrors (keep in sync):
 *   scripts/lib/config-dir.mjs   — ESM hook/HUD runtime
 *   scripts/lib/config-dir.cjs   — CJS bridge runtime
 *   scripts/lib/config-dir.sh    — POSIX shell runtime
 */
import { join, normalize, parse, sep } from 'path';
import { homedir } from 'os';
/**
 * Strip a single trailing path separator (preserve filesystem root).
 * @internal Shared with scripts/lib/config-dir.{mjs,cjs,sh} — keep in sync.
 */
function stripTrailingSep(p) {
    if (!p.endsWith(sep)) {
        return p;
    }
    return p === parse(p).root ? p : p.slice(0, -1);
}
/**
 * Expand a leading `~` (bare, `~/`, or `~\`) to the user's home directory
 * and normalize the result.
 */
export function expandHomePath(path) {
    const home = homedir();
    if (path === '~') {
        return normalize(home);
    }
    if (path.startsWith('~/') || path.startsWith('~\\')) {
        return normalize(join(home, path.slice(2)));
    }
    return normalize(path);
}
/**
 * Resolve the Claude Code configuration directory.
 *
 * Honours CLAUDE_CONFIG_DIR (absolute path, or ~-prefixed) with fallback
 * to ~/.claude.  Trailing separators are stripped; filesystem roots are
 * preserved.
 */
export function getClaudeConfigDir() {
    const configured = process.env.CLAUDE_CONFIG_DIR?.trim();
    if (!configured) {
        return stripTrailingSep(normalize(join(homedir(), '.claude')));
    }
    return stripTrailingSep(expandHomePath(configured));
}
/**
 * Resolve the OMC global configuration/cache directory under the active Claude
 * config dir. This keeps hook/updater/HUD caches aligned with CLAUDE_CONFIG_DIR
 * instead of mixing in ~/.omc.
 */
export function getOmcConfigDir() {
    return join(getClaudeConfigDir(), '.omc');
}
/** Resolve the canonical update-check cache file path. */
export function getUpdateCheckCachePath() {
    return join(getOmcConfigDir(), 'update-check.json');
}
//# sourceMappingURL=config-dir.js.map