import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { resolveInstructionFiles, shouldInjectRootAgentsMd } from '../hooks/native-agents-md.js';
describe('native AGENTS.md detection', () => {
    let root;
    let configDir;
    let project;
    let env;
    function writeUserSettings(settings, dir = configDir) {
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, 'settings.json'), typeof settings === 'string' ? settings : JSON.stringify(settings));
    }
    function instructionFilesSettings(value) {
        return { pluginConfigs: { 'agents-md@builtin': { options: { instructionFiles: value } } } };
    }
    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), 'omc-native-agents-md-'));
        configDir = join(root, 'config');
        project = join(root, 'workspace', 'project');
        mkdirSync(project, { recursive: true });
        env = { CLAUDE_CONFIG_DIR: configDir, HOME: join(root, 'home') };
    });
    afterEach(() => {
        rmSync(root, { recursive: true, force: true });
    });
    describe('resolveInstructionFiles', () => {
        it('returns the string value set in the user settings file', () => {
            writeUserSettings(instructionFilesSettings('claude-md'));
            expect(resolveInstructionFiles(project, env)).toBe('claude-md');
        });
        it('treats a missing user settings file as absent', () => {
            expect(resolveInstructionFiles(project, env)).toBeUndefined();
        });
        it('treats malformed JSON as absent', () => {
            writeUserSettings('{ "pluginConfigs": ');
            expect(resolveInstructionFiles(project, env)).toBeUndefined();
        });
        it('treats a non-string value as absent', () => {
            writeUserSettings(instructionFilesSettings(['claude-md-and-agents-md']));
            expect(resolveInstructionFiles(project, env)).toBeUndefined();
        });
        it('treats a JSON null settings file as absent', () => {
            writeUserSettings('null');
            expect(resolveInstructionFiles(project, env)).toBeUndefined();
        });
        it('ignores the option when only the project settings files set it', () => {
            writeUserSettings(instructionFilesSettings('claude-md'), join(project, '.claude'));
            writeFileSync(join(project, '.claude', 'settings.local.json'), JSON.stringify(instructionFilesSettings('claude-md')));
            expect(resolveInstructionFiles(project, env)).toBeUndefined();
            // Absent in the user file, so the default applies and no CLAUDE.md exists: the project's
            // `claude-md` would have forced injection had it been read.
            expect(shouldInjectRootAgentsMd(project, env)).toBe(false);
        });
        it('reads CLAUDE_CONFIG_DIR in preference to HOME', () => {
            writeUserSettings(instructionFilesSettings('claude-md'), join(root, 'home', '.claude'));
            writeUserSettings(instructionFilesSettings('claude-md-and-agents-md'));
            expect(resolveInstructionFiles(project, env)).toBe('claude-md-and-agents-md');
        });
        it('reads HOME from the env it is given, never the process environment', () => {
            const homeOnlyEnv = { HOME: join(root, 'home') };
            writeUserSettings(instructionFilesSettings('claude-md'), join(root, 'home', '.claude'));
            writeUserSettings(instructionFilesSettings('claude-md-and-agents-md'), join(root, 'process-config'));
            const previous = process.env.CLAUDE_CONFIG_DIR;
            try {
                process.env.CLAUDE_CONFIG_DIR = join(root, 'process-config');
                expect(resolveInstructionFiles(project, homeOnlyEnv)).toBe('claude-md');
            }
            finally {
                if (previous === undefined)
                    delete process.env.CLAUDE_CONFIG_DIR;
                else
                    process.env.CLAUDE_CONFIG_DIR = previous;
            }
        });
    });
    describe('shouldInjectRootAgentsMd', () => {
        it('skips injection when Claude Code always loads AGENTS.md', () => {
            writeUserSettings(instructionFilesSettings('claude-md-and-agents-md'));
            expect(shouldInjectRootAgentsMd(project, env)).toBe(false);
        });
        it('injects when Claude Code loads only CLAUDE.md', () => {
            writeUserSettings(instructionFilesSettings('claude-md'));
            expect(shouldInjectRootAgentsMd(project, env)).toBe(true);
        });
        it('injects when Claude Code loads only managed instructions', () => {
            writeUserSettings(instructionFilesSettings('managed-only'));
            expect(shouldInjectRootAgentsMd(project, env)).toBe(true);
        });
        describe('when the option is absent, applying the claude-md-or-agents-md default', () => {
            it('skips injection when no settings file exists and no CLAUDE.md exists up the tree', () => {
                expect(shouldInjectRootAgentsMd(project, env)).toBe(false);
            });
            it('skips injection when the settings file has no instructionFiles key and no CLAUDE.md exists', () => {
                writeUserSettings({ pluginConfigs: {} });
                expect(shouldInjectRootAgentsMd(project, env)).toBe(false);
            });
            it('injects when the settings file has no instructionFiles key and the project has a CLAUDE.md', () => {
                writeUserSettings({ pluginConfigs: {} });
                writeFileSync(join(project, 'CLAUDE.md'), '# project\n');
                expect(shouldInjectRootAgentsMd(project, env)).toBe(true);
            });
            it('skips injection when malformed user settings hide the option and no CLAUDE.md exists', () => {
                writeUserSettings('not json');
                expect(shouldInjectRootAgentsMd(project, env)).toBe(false);
            });
            it('injects when malformed user settings hide the option and an ancestor has a CLAUDE.md', () => {
                writeUserSettings('not json');
                writeFileSync(join(root, 'workspace', 'CLAUDE.md'), '# parent\n');
                expect(shouldInjectRootAgentsMd(project, env)).toBe(true);
            });
            it('skips injection when the option is not a string and no CLAUDE.md exists', () => {
                writeUserSettings(instructionFilesSettings(42));
                expect(shouldInjectRootAgentsMd(project, env)).toBe(false);
            });
            it('injects when the option is not a string and the project has a .claude/CLAUDE.md', () => {
                writeUserSettings(instructionFilesSettings(42));
                mkdirSync(join(project, '.claude'), { recursive: true });
                writeFileSync(join(project, '.claude', 'CLAUDE.md'), '# nested\n');
                expect(shouldInjectRootAgentsMd(project, env)).toBe(true);
            });
        });
        it('injects when the option holds an undocumented value', () => {
            writeUserSettings(instructionFilesSettings('agents-md-only'));
            expect(shouldInjectRootAgentsMd(project, env)).toBe(true);
        });
        describe('under claude-md-or-agents-md', () => {
            beforeEach(() => {
                writeUserSettings(instructionFilesSettings('claude-md-or-agents-md'));
            });
            it('skips injection when no CLAUDE.md exists anywhere up the tree', () => {
                expect(shouldInjectRootAgentsMd(project, env)).toBe(false);
            });
            it('injects when a CLAUDE.md exists in an ancestor directory', () => {
                writeFileSync(join(root, 'workspace', 'CLAUDE.md'), '# parent\n');
                expect(shouldInjectRootAgentsMd(project, env)).toBe(true);
            });
            it('injects when a CLAUDE.local.md exists in the project', () => {
                writeFileSync(join(project, 'CLAUDE.local.md'), '# local\n');
                expect(shouldInjectRootAgentsMd(project, env)).toBe(true);
            });
            it('injects when a .claude/CLAUDE.md exists in the project', () => {
                mkdirSync(join(project, '.claude'), { recursive: true });
                writeFileSync(join(project, '.claude', 'CLAUDE.md'), '# nested\n');
                expect(shouldInjectRootAgentsMd(project, env)).toBe(true);
            });
        });
        describe('with a project below HOME and no CLAUDE_CONFIG_DIR', () => {
            let home;
            let homeProject;
            let homeEnv;
            beforeEach(() => {
                home = join(root, 'home');
                homeProject = join(home, 'src', 'project');
                mkdirSync(homeProject, { recursive: true });
                homeEnv = { HOME: home };
                writeUserSettings(instructionFilesSettings('claude-md-or-agents-md'), join(home, '.claude'));
            });
            it('skips injection although the user memory file HOME/.claude/CLAUDE.md exists', () => {
                writeFileSync(join(home, '.claude', 'CLAUDE.md'), '# user memory\n');
                expect(shouldInjectRootAgentsMd(homeProject, homeEnv)).toBe(false);
            });
            it('skips injection when only the user memory file exists and the option is absent', () => {
                writeUserSettings({}, join(home, '.claude'));
                writeFileSync(join(home, '.claude', 'CLAUDE.md'), '# user memory\n');
                expect(shouldInjectRootAgentsMd(homeProject, homeEnv)).toBe(false);
            });
            it('injects when a plain HOME/CLAUDE.md exists as a project-kind ancestor', () => {
                writeFileSync(join(home, '.claude', 'CLAUDE.md'), '# user memory\n');
                writeFileSync(join(home, 'CLAUDE.md'), '# home project\n');
                expect(shouldInjectRootAgentsMd(homeProject, homeEnv)).toBe(true);
            });
            it('counts HOME/.claude/CLAUDE.md when CLAUDE_CONFIG_DIR moves the user memory elsewhere', () => {
                writeUserSettings(instructionFilesSettings('claude-md-or-agents-md'));
                writeFileSync(join(home, '.claude', 'CLAUDE.md'), '# not user memory now\n');
                expect(shouldInjectRootAgentsMd(homeProject, { ...homeEnv, CLAUDE_CONFIG_DIR: configDir })).toBe(true);
            });
        });
        it('never injects when OMC_SESSION_START_AGENTS_MD is off, even under claude-md', () => {
            writeUserSettings(instructionFilesSettings('claude-md'));
            expect(shouldInjectRootAgentsMd(project, { ...env, OMC_SESSION_START_AGENTS_MD: 'off' })).toBe(false);
        });
        it('always injects when OMC_SESSION_START_AGENTS_MD is on, even under claude-md-and-agents-md', () => {
            writeUserSettings(instructionFilesSettings('claude-md-and-agents-md'));
            expect(shouldInjectRootAgentsMd(project, { ...env, OMC_SESSION_START_AGENTS_MD: 'on' })).toBe(true);
        });
        it('falls back to the automatic rule when OMC_SESSION_START_AGENTS_MD holds another value', () => {
            writeUserSettings(instructionFilesSettings('claude-md-and-agents-md'));
            expect(shouldInjectRootAgentsMd(project, { ...env, OMC_SESSION_START_AGENTS_MD: 'yes' })).toBe(false);
        });
    });
});
//# sourceMappingURL=native-agents-md.test.js.map