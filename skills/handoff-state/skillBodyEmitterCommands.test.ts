// The script commands in the printed /handoff-state skill body can run.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { buildBodyIn, createRepo, getSessionId } from "./skillBodyEmitterTestHelpers.ts";
import { createPluginCopy, readAllowedScriptCommands } from "./skillBodyEmitterCommandsTestHelpers.ts";

// These tests start processes: on a busy machine they can pass the 5 second default limit.
test("test_printed_commands_match_the_allowed_tools", { timeout: 30000 }, () => {
    const skillFolder = join(createPluginCopy(), "skills", "handoff-state");
    const result = spawnSync(process.execPath, [join(skillFolder, "skillBodyEmitter.ts"), getSessionId()], { cwd: createRepo(), encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    const commands = readAllowedScriptCommands(skillFolder);
    assert.equal(commands.length, 3);
    for (const command of commands)
        assert.ok(result.stdout.includes(`\`${command} `), `${command}\n${result.stdout}`);
});

test("test_printed_scripts_exist", { timeout: 30000 }, () => {
    const body = buildBodyIn(createRepo());
    const scriptPaths: string[] = [];
    for (const match of body.matchAll(/`bun "([^"]+)"/g))
        scriptPaths.push(match[1]!);
    assert.equal(scriptPaths.length, 3);
    for (const scriptPath of scriptPaths)
        assert.ok(existsSync(scriptPath), scriptPath);
});
