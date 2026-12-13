// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

function getHooksRoot(): string {
    return resolve(import.meta.dirname, "..");
}

export function getWordLimitKey(): string {
    return "CLAUDE_HOOKS_REFLOW_WORD_LIMIT";
}

function readReportSettings(): object {
    return JSON.parse(readFileSync(`${getHooksRoot()}/dispatcher/dispatch.json`, "utf8")).values.debtRatchet;
}

function buildWords(count: number): string {
    const wordList = Array(count).fill("word");
    return wordList.join(" ");
}

// A hook code copy with its own settings file, so no test touches the real settings.
export function createHooksCopy(limiterValues: object | undefined): string {
    const hooksRoot = getHooksRoot();
    const copy = realpathSync(mkdtempSync(`${tmpdir()}/word limit hooks-`));
    // for (const folder of ["comment-length-limiter", "shared", "debt-ratchet", "skills/clear-debt-ratchet", "skills/prune-tests", "skills/prune-shared-tasklist"])
    for (const folder of ["comment-length-limiter", "shared", "debt-ratchet", "skills/clear-dead-code","skills/clear-debt-ratchet", "skills/prune-tests", "skills/prune-shared-tasklist"])
        cpSync(`${hooksRoot}/${folder}`, `${copy}/${folder}`, { recursive: true });
    symlinkSync(`${hooksRoot}/node_modules`, `${copy}/node_modules`);
    mkdirSync(`${copy}/dispatcher`);
    const values = { debtRatchet: { ...readReportSettings(), CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR: `${copy}/ledger` }, commentLengthLimiter: limiterValues };
    writeFileSync(`${copy}/dispatcher/dispatch.json`, JSON.stringify({ enablements: {}, values }));
    return copy;
}

export function createRepo(text: string): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/word limit repo-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    writeFileSync(`${repo}/sample.ts`, text);
    return repo;
}

export function executeStopHook(copy: string, text: string): ReturnType<typeof spawnSync> {
    const repo = createRepo(text);
    writeFileSync(`${repo}/stop-session.json`, JSON.stringify({ editedFiles: [`${repo}/sample.ts`] }));
    const input = {
        hook_event_name: "Stop", session_id: "stop-session", transcript_path: "/t/stop-session.jsonl",
        settings: { CLAUDE_HOOKS_SESSION_STATE_DIR: repo, CLAUDE_HOOKS_REFLOW_MAX_REWRITES: "2" },
    };
    return spawnSync("bun", [`${copy}/comment-length-limiter/commentLengthLimiter.ts`], { input: JSON.stringify(input), env: { ...process.env, HOME: repo }, encoding: "utf8" });
}

export function assertBadWordLimitThrowsAndNamesTheKey(limiterValues: object | undefined): void {
    const result = executeStopHook(createHooksCopy(limiterValues), "// a comment\n");
    assert.notEqual(result.status, 0);
    assert.ok(String(result.stderr).includes(getWordLimitKey()), String(result.stderr));
}

export function isStopBlocked(copy: string, wordCount: number): boolean {
    const result = executeStopHook(copy, `// ${buildWords(wordCount)}\n`);
    assert.equal(result.status, 0, String(result.stderr));
    return String(result.stdout).includes(`"decision":"block"`);
}

export function listReportedCommentLines(copy: string, wordCount: number): number[] {
    const repo = createRepo(`// ${buildWords(wordCount)}\n`);
    const result = spawnSync("bun", [`${copy}/debt-ratchet/debtRatchetReport.ts`], { cwd: repo, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    const logPath = result.stdout.match(/Debt log written: (.*)/)![1];
    return JSON.parse(readFileSync(logPath, "utf8")).details[`${repo}/sample.ts`].longCommentLines;
}
