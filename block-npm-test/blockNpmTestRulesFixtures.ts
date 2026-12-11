// test-helpers
import { strict as assert } from "node:assert";
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { execSync, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";

function getHookSettings(): Record<string, string> {
    return {
        CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_DIR: "/tmp/tasktools-npm-test",
        CLAUDE_HOOKS_BLOCK_NPM_TEST_KILL_AFTER_SECONDS: "3600",
        CLAUDE_HOOKS_BLOCK_NPM_TEST_TEST_TIMEOUT_MS: "120000",
        CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_MAX_AGE_MS: "604800000",
    };
}

export function getCtxExecuteToolName(): string {
    return "mcp__plugin_context-mode_context-mode__ctx_execute";
}

function getRealBunPath(): string {
    return execSync("command -v bun", { encoding: "utf8" }).trim();
}

export enum HookOutcome {
    Silent = "silent",
    RunInBackground = "run in background",
    DeniedWithoutRun = "denied without run",
}

// Fake runners, so no real test runner starts and nothing is downloaded.
function createFakeProgramFolder(): string {
    const folder = mkdtempSync(`${tmpdir()}/fake-runners-`);
    const fakePrograms = ["bun", "bunx", "npm", "npx", "pnpm", "yarn", "node", "tsx", "pytest", "python", "python3", "make", "jest", "rtk", "timeout"];
    for (const program of fakePrograms) {
        writeFileSync(`${folder}/${program}`, "#!/bin/sh\nexit 0\n");
        chmodSync(`${folder}/${program}`, 0o755);
    }
    return folder;
}

export function createProjectFolder(scripts?: Record<string, string>): string {
    const folder = mkdtempSync(`${tmpdir()}/rules-project-`);
    if (scripts !== undefined)
        writeFileSync(`${folder}/package.json`, JSON.stringify({ scripts }));
    return folder;
}

function spawnHook(toolInput: Record<string, string>, project: string, toolName: string) {
    const fakeFolder = createFakeProgramFolder();
    const env = { ...process.env, HOME: fakeFolder, PATH: `${fakeFolder}:${process.env.PATH}` };
    const input = JSON.stringify({ cwd: project, tool_name: toolName, tool_input: toolInput, settings: getHookSettings() });
    return spawnSync(getRealBunPath(), [`${import.meta.dirname}/blockNpmTest.ts`], { input, encoding: "utf8", env });
}

export function getHookOutcome(toolInput: Record<string, string>, project: string, toolName = "Bash"): HookOutcome {
    const hook = spawnHook(toolInput, project, toolName);
    assert.equal(hook.status, 0, hook.stderr);
    if (hook.stdout === "")
        return HookOutcome.Silent;
    const output = JSON.parse(hook.stdout).hookSpecificOutput;
    assert.equal(output.permissionDecision, "deny");
    const monitorCommand = output.permissionDecisionReason.match(/monitorTestRun\.ts (\S+\.log)/);
    if (monitorCommand === null)
        return HookOutcome.DeniedWithoutRun;
    const monitor = spawnSync(getRealBunPath(), [`${import.meta.dirname}/monitorTestRun.ts`, monitorCommand[1], "30"], { encoding: "utf8" });
    assert.match(monitor.stdout, /TEST RUN FINISHED/);
    return HookOutcome.RunInBackground;
}

export function getDeployScript(): string {
    return "bun test && ./deploy.sh";
}

// The chat folder and its subfolder x each get their own package.json.
export function createProjectWithSubfolder(chatScripts: Record<string, string>, subfolderScripts: Record<string, string>): string {
    const folder = createProjectFolder(chatScripts);
    mkdirSync(`${folder}/x`);
    writeFileSync(`${folder}/x/package.json`, JSON.stringify({ scripts: subfolderScripts }));
    return folder;
}
