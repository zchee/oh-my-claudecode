/**
 * Twin of templates/hooks/lib/native-agents-md.mjs; keep the two aligned.
 *
 * Decides whether the SessionStart hook injects the root AGENTS.md itself or
 * leaves it to Claude Code's agents-md@builtin plugin, which reads the option
 * `pluginConfigs["agents-md@builtin"].options.instructionFiles` from the user
 * settings file only (project and local settings files are ignored upstream).
 */
type Env = Record<string, string | undefined>;
/**
 * Read `instructionFiles` from the user settings file. A missing or unreadable
 * file, malformed JSON or a non-string value yields `undefined`.
 */
export declare function resolveInstructionFiles(_directory: string, env?: Env): string | undefined;
/**
 * True when the hook should inject the root AGENTS.md, false when Claude Code
 * loads it natively. `OMC_SESSION_START_AGENTS_MD=on|off` overrides the
 * automatic rule. Never throws.
 */
export declare function shouldInjectRootAgentsMd(directory: string, env?: Env): boolean;
export {};
//# sourceMappingURL=native-agents-md.d.ts.map