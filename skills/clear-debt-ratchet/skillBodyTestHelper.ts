// test-helpers
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { buildSkillBody } from "./skillBodyEmitter.ts";

export function getMaxFileLines(): number {
    return 100;
}

export function getReportPath(): string {
    return resolve(import.meta.dirname, "../../debt-ratchet/debtRatchetReport.ts");
}

export function getOrderPath(): string {
    return resolve(import.meta.dirname, "orderDebtFixes.ts");
}

export function getWritePath(): string {
    return resolve(import.meta.dirname, "writeFixWorkflow.ts");
}

// A new git repo outside dotfiles.
export function createFolder(): string {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/clear debt body-`));
    spawnSync("git", ["init", "-q"], { cwd: folder });
    return folder;
}

// Creates each source file. Each has one debt item; a path in longPaths is over the line limit.
export function writeDebtLog(repo: string, logPath: string, shortPaths: string[], longPaths: string[]): void {
    const files: Record<string, number> = {};
    const details: Record<string, object> = {};
    for (const path of [...shortPaths, ...longPaths]) {
        writeFileSync(`${repo}/${path}`, "x\n");
        const lineCount = longPaths.includes(path) ? getMaxFileLines() + 1 : 10;
        files[path] = 1;
        details[path] = { eslintLines: [1], eslintMessages: [{ line: 1, column: 1, message: "x" }], longCommentLines: [], lineCount, missingTest: false };
    }
    writeFileSync(logPath, JSON.stringify({ files, total: Object.keys(files).length, details }));
}

export function getCopyPath(repo: string): string {
    return `${repo}/.claude_hooks/clear-debt-ratchet/clearDebtFixFiles.workflow.js`;
}

export function getPromptsFolder(repo: string): string {
    return `${repo}/.claude_hooks/clear-debt-ratchet/prompts`;
}

export function buildBodyFromLog(commandText: string, shortPaths: string[], longPaths: string[]): { body: string; repo: string; logPath: string } {
    const repo = createFolder();
    const logPath = `${repo}/log.json`;
    writeDebtLog(repo, logPath, shortPaths, longPaths);
    const body = buildSkillBody(commandText, repo, logPath, getMaxFileLines());
    return { body, repo, logPath };
}
