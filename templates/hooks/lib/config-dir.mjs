import { statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, normalize, parse, sep } from 'node:path';

function stripTrailingSep(p) {
  if (!p.endsWith(sep)) {
    return p;
  }

  return p === parse(p).root ? p : p.slice(0, -1);
}

// Mirrors src/utils/config-dir.ts:expandHomePath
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

export function getClaudeConfigDir() {
  const configured = process.env.CLAUDE_CONFIG_DIR?.trim();

  if (!configured) {
    return stripTrailingSep(normalize(join(homedir(), '.claude')));
  }

  return stripTrailingSep(expandHomePath(configured));
}

export function getOmcConfigDir() {
  return join(getClaudeConfigDir(), '.omc');
}

export function getUpdateCheckCachePath() {
  return join(getOmcConfigDir(), 'update-check.json');
}

const warnedMissingUserConfigPaths = new Set();

function isRegularFile(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

// Mirrors src/utils/paths.ts:getOmcUserConfigPath
export function getOmcUserConfigPath() {
  const configured = process.env.OMC_USER_CONFIG?.trim();
  if (!configured) {
    const configHome = process.platform === 'win32'
      ? process.env.APPDATA || join(homedir(), 'AppData', 'Roaming')
      : process.env.XDG_CONFIG_HOME || join(homedir(), '.config');
    return join(configHome, 'claude-omc', 'config.jsonc');
  }

  const configPath = expandHomePath(configured);
  if (!isRegularFile(configPath) && !warnedMissingUserConfigPaths.has(configPath)) {
    warnedMissingUserConfigPaths.add(configPath);
    console.warn(`[omc] OMC_USER_CONFIG does not point to a file: ${configPath}`);
  }
  return configPath;
}
