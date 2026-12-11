// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename } from "node:path";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";

interface ScriptRun {
    run: SpawnSyncReturns<string>;
    repo: string;
    subfolder: string;
}

export function getLogPath(repo: string): string {
    const ledgerFolder = getValues(readSettings(getDispatcherDirectory()), "debtRatchet").CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR;
    mkdirSync(ledgerFolder, { recursive: true });
    return `${ledgerFolder}/repo-${basename(repo)}.json`;
}

// Writes a debt log in which each path in fixFiles has debt and is short.
export function writeDebtLog(logPath: string, fixFiles: string[]): void {
    const files: Record<string, number> = {};
    const details: Record<string, object> = {};
    for (const path of fixFiles) {
        files[path] = 1;
        // details[path] = { eslintLines: [1], longCommentLines: [], lineCount: 10, missingTest: false };
        details[path] = { eslintLines: [1], eslintMessages: [{ line: 1, column: 1, message: "Unexpected any." }], longCommentLines: [], lineCount: 10, missingTest: false };
    }
    writeFileSync(logPath, JSON.stringify({ files, total: fixFiles.length, details }));
}

// A new git repo outside dotfiles, with a subfolder.
export function createRepo(): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/write fix workflow-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    mkdirSync(`${repo}/sub`);
    return repo;
}

function spawnScript(repo: string, scriptArguments: string[]): SpawnSyncReturns<string> {
    return spawnSync("bun", [`${import.meta.dirname}/writeFixWorkflow.ts`, ...scriptArguments], { cwd: `${repo}/sub`, encoding: "utf8" });
}

export { spawnScript as runScript };

// Writes the source files and a debt log, runs the script in the subfolder, then removes the log.
export function executeScript(scriptArguments: string[], fixFiles: string[], repo: string = createRepo()): ScriptRun {
    for (const path of fixFiles)
        writeFileSync(path.startsWith("/") ? path : `${repo}/${path}`, "x\n");
    const logPath = getLogPath(repo);
    writeDebtLog(logPath, fixFiles);
    const run = spawnScript(repo, scriptArguments);
    rmSync(logPath);
    return { run, repo, subfolder: `${repo}/sub` };
}

export function readFixJobs(scriptPath: string): [string, string][] {
    const line = readFileSync(scriptPath, "utf8").match(/^const fixJobs = (.*)$/m);
    assert.ok(line, "no fixJobs line");
    return JSON.parse(line[1]);
}

export function listPromptFiles(repo: string): string[] {
    return readdirSync(`${repo}/.claude_hooks/clear-debt-ratchet/prompts`).sort();
}
