// The script commands in the printed /handoff-state skill body can run.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildBodyIn, createFolder, createRepo, getEmitterPath, getSessionId, getTemplatePath } from "./skillBodyEmitterTestHelpers.ts";

// A copy of the plugin parts in a folder with a space, run as Claude Code runs it.
function createPluginCopy(): string {
    const pluginRoot = join(createFolder(), "plugin copy");
    mkdirSync(join(pluginRoot, "skills", "handoff-state"), { recursive: true });
    mkdirSync(join(pluginRoot, "shared"));
    cpSync(getEmitterPath(), join(pluginRoot, "skills", "handoff-state", "skillBodyEmitter.ts"));
    cpSync(getTemplatePath(), join(pluginRoot, "shared", "idle-state-template.json"));
    return pluginRoot;
}

function readAllowedScriptCommands(skillFolder: string): string[] {
    const skillText = readFileSync(join(import.meta.dirname, "SKILL.md"), "utf8");
    const commands: string[] = [];
    for (const match of skillText.matchAll(/Bash\((bun "[^"]+") \*\)/g)) {
        const isEmitter = match[1]!.includes("skillBodyEmitter");
        if (!isEmitter)
            commands.push(match[1]!.replace("${CLAUDE_SKILL_DIR}", skillFolder));
    }
    return commands;
}

function assertPrintedCommandsMatchTheAllowedTools(): void {
    const skillFolder = join(createPluginCopy(), "skills", "handoff-state");
    const result = spawnSync(process.execPath, [join(skillFolder, "skillBodyEmitter.ts"), getSessionId()], { cwd: createRepo(), encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    const commands = readAllowedScriptCommands(skillFolder);
    assert.equal(commands.length, 3);
    for (const command of commands)
        assert.ok(result.stdout.includes(`\`${command} `), `${command}\n${result.stdout}`);
}

function assertPrintedScriptsExist(): void {
    const body = buildBodyIn(createRepo());
    const scriptPaths: string[] = [];
    for (const match of body.matchAll(/`bun "([^"]+)"/g))
        scriptPaths.push(match[1]!);
    assert.equal(scriptPaths.length, 3);
    for (const scriptPath of scriptPaths)
        assert.ok(existsSync(scriptPath), scriptPath);
}

// These tests start processes: on a busy machine they can pass the 5 second default limit.
test("test_printed_commands_match_the_allowed_tools", { timeout: 30000 }, assertPrintedCommandsMatchTheAllowedTools);
test("test_printed_scripts_exist", { timeout: 30000 }, assertPrintedScriptsExist);
