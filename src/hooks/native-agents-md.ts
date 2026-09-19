/**
 * Twin of templates/hooks/lib/native-agents-md.mjs; keep the two aligned.
 *
 * Decides whether the SessionStart hook injects the root AGENTS.md itself or
 * leaves it to Claude Code's agents-md@builtin plugin, which reads the option
 * `pluginConfigs["agents-md@builtin"].options.instructionFiles` from the user
 * settings file only (project and local settings files are ignored upstream).
 */

import { existsSync, readFileSync } from 'fs';
import { homedir } from 'os';
import { dirname, join, resolve } from 'path';
import { expandHomePath } from '../utils/config-dir.js';

type Env = Record<string, string | undefined>;

const CLAUDE_MD_CANDIDATES = ['CLAUDE.md', 'CLAUDE.local.md', join('.claude', 'CLAUDE.md')];

// Resolved from `env` alone, so callers (and tests) decide which settings are read.
function claudeConfigDir(env: Env): string {
  const configured = env.CLAUDE_CONFIG_DIR?.trim();
  if (configured) return resolve(expandHomePath(configured));
  const home = env.HOME?.trim() || homedir();
  return resolve(home, '.claude');
}

/**
 * Read `instructionFiles` from the user settings file. A missing or unreadable
 * file, malformed JSON or a non-string value yields `undefined`.
 */
export function resolveInstructionFiles(_directory: string, env: Env = process.env): string | undefined {
  try {
    const settings = JSON.parse(readFileSync(join(claudeConfigDir(env), 'settings.json'), 'utf-8')) as {
      pluginConfigs?: Record<string, { options?: { instructionFiles?: unknown } } | undefined>;
    } | null;
    const value = settings?.pluginConfigs?.['agents-md@builtin']?.options?.instructionFiles;
    return typeof value === 'string' ? value : undefined;
  } catch {
    return undefined;
  }
}

// The user memory file <configDir>/CLAUDE.md is kind "user" to Claude Code and does not
// count as a project CLAUDE.md, even when the walk passes through its directory.
function claudeMdExistsInAncestry(directory: string, env: Env): boolean {
  try {
    const userMemoryPath = join(claudeConfigDir(env), 'CLAUDE.md');
    let current = resolve(directory);
    for (;;) {
      const here = current;
      if (CLAUDE_MD_CANDIDATES.some((name) => join(here, name) !== userMemoryPath && existsSync(join(here, name)))) {
        return true;
      }
      const parent = dirname(current);
      if (parent === current) {
        return false;
      }
      current = parent;
    }
  } catch {
    return false;
  }
}

/**
 * True when the hook should inject the root AGENTS.md, false when Claude Code
 * loads it natively. `OMC_SESSION_START_AGENTS_MD=on|off` overrides the
 * automatic rule. Never throws.
 */
export function shouldInjectRootAgentsMd(directory: string, env: Env = process.env): boolean {
  const override = env.OMC_SESSION_START_AGENTS_MD;
  if (override === 'off') return false;
  if (override === 'on') return true;

  const instructionFiles = resolveInstructionFiles(directory, env);
  if (instructionFiles === 'claude-md-and-agents-md') return false;
  // Absent means Claude Code's documented default, claude-md-or-agents-md.
  if (instructionFiles === undefined || instructionFiles === 'claude-md-or-agents-md') {
    return claudeMdExistsInAncestry(directory, env);
  }
  return true;
}
