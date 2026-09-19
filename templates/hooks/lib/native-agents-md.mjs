// Twin of src/hooks/native-agents-md.ts; keep the two aligned.
//
// Decides whether the SessionStart hook injects the root AGENTS.md itself or
// leaves it to Claude Code's agents-md@builtin plugin, which reads the option
// `pluginConfigs["agents-md@builtin"].options.instructionFiles` from the user
// settings file only (project and local settings files are ignored upstream).
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { expandHomePath } from './config-dir.mjs';

const CLAUDE_MD_CANDIDATES = ['CLAUDE.md', 'CLAUDE.local.md', join('.claude', 'CLAUDE.md')];

// Resolved from `env` alone, so callers (and tests) decide which settings are read.
function claudeConfigDir(env) {
  const configured = typeof env.CLAUDE_CONFIG_DIR === 'string' ? env.CLAUDE_CONFIG_DIR.trim() : '';
  if (configured) return resolve(expandHomePath(configured));
  const home = typeof env.HOME === 'string' && env.HOME.trim() ? env.HOME.trim() : homedir();
  return resolve(home, '.claude');
}

export function resolveInstructionFiles(directory, env = process.env) {
  try {
    const settings = JSON.parse(readFileSync(join(claudeConfigDir(env), 'settings.json'), 'utf-8'));
    const value = settings?.pluginConfigs?.['agents-md@builtin']?.options?.instructionFiles;
    return typeof value === 'string' ? value : undefined;
  } catch {
    return undefined;
  }
}

// The user memory file <configDir>/CLAUDE.md is kind "user" to Claude Code and does not
// count as a project CLAUDE.md, even when the walk passes through its directory.
function claudeMdExistsInAncestry(directory, env) {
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

export function shouldInjectRootAgentsMd(directory, env = process.env) {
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
