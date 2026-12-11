// The comment word limit comes from the settings file, in the report, the Stop hook and the fix prompt.
import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

function getHooksRoot(): string {
    return resolve(import.meta.dirname, "..");
}

function getWordLimitKey(): string {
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
function createHooksCopy(limiterValues: object | undefined): string {
    const hooksRoot = getHooksRoot();
    const copy = realpathSync(mkdtempSync(`${tmpdir()}/word limit hooks-`));
    for (const folder of ["comment-length-limiter", "shared", "debt-ratchet", "skills/clear-debt-ratchet", "skills/prune-tests", "skills/prune-shared-tasklist"])
        cpSync(`${hooksRoot}/${folder}`, `${copy}/${folder}`, { recursive: true });
    symlinkSync(`${hooksRoot}/node_modules`, `${copy}/node_modules`);
    mkdirSync(`${copy}/dispatcher`);
    const values = { debtRatchet: { ...readReportSettings(), CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR: `${copy}/ledger` }, commentLengthLimiter: limiterValues };
    writeFileSync(`${copy}/dispatcher/dispatch.json`, JSON.stringify({ enablements: {}, values }));
    return copy;
}

function createRepo(text: string): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/word limit repo-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    writeFileSync(`${repo}/sample.ts`, text);
    return repo;
}

function executeStopHook(copy: string, text: string): ReturnType<typeof spawnSync> {
    const repo = createRepo(text);
    writeFileSync(`${repo}/stop-session.json`, JSON.stringify({ editedFiles: [`${repo}/sample.ts`] }));
    const input = {
        hook_event_name: "Stop", session_id: "stop-session", transcript_path: "/t/stop-session.jsonl",
        settings: { CLAUDE_HOOKS_SESSION_STATE_DIR: repo, CLAUDE_HOOKS_REFLOW_MAX_REWRITES: "2" },
    };
    return spawnSync("bun", [`${copy}/comment-length-limiter/commentLengthLimiter.ts`], { input: JSON.stringify(input), env: { ...process.env, HOME: repo }, encoding: "utf8" });
}

function isStopBlocked(copy: string, wordCount: number): boolean {
    const result = executeStopHook(copy, `// ${buildWords(wordCount)}\n`);
    assert.equal(result.status, 0, String(result.stderr));
    return String(result.stdout).includes(`"decision":"block"`);
}

function listReportedCommentLines(copy: string, wordCount: number): number[] {
    const repo = createRepo(`// ${buildWords(wordCount)}\n`);
    const result = spawnSync("bun", [`${copy}/debt-ratchet/debtRatchetReport.ts`], { cwd: repo, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    const logPath = result.stdout.match(/Debt log written: (.*)/)![1];
    return JSON.parse(readFileSync(logPath, "utf8")).details[`${repo}/sample.ts`].longCommentLines;
}

function assertLimit20BlocksTheStopAt20And21Words(): void {
    const copy = createHooksCopy({ [getWordLimitKey()]: "20" });
    assert.equal(isStopBlocked(copy, 19), false);
    assert.equal(isStopBlocked(copy, 20), true);
    assert.equal(isStopBlocked(copy, 21), true);
}

test("test_limit_20_blocks_the_stop_at_20_and_21_words_and_not_at_19", assertLimit20BlocksTheStopAt20And21Words);

function assertLimit12ChangesWhatTheStopHookBlocks(): void {
    const copy = createHooksCopy({ [getWordLimitKey()]: "12" });
    assert.equal(isStopBlocked(copy, 11), false);
    assert.equal(isStopBlocked(copy, 12), true);
}

test("test_limit_12_changes_what_the_stop_hook_blocks", assertLimit12ChangesWhatTheStopHookBlocks);

function assertLimit12ChangesWhatTheDebtReportLists(): void {
    const copy = createHooksCopy({ [getWordLimitKey()]: "12" });
    assert.deepEqual(listReportedCommentLines(copy, 11), []);
    assert.deepEqual(listReportedCommentLines(copy, 12), [1]);
}

test("test_limit_12_changes_what_the_debt_report_lists", assertLimit12ChangesWhatTheDebtReportLists);

function writePromptPrinterScript(script: string): void {
    writeFileSync(script, `import { collectFixFacts } from "./skills/clear-debt-ratchet/buildFixPrompt.ts";
import { formatFixPrompt } from "./skills/clear-debt-ratchet/formatFixPrompt.ts";
const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [1], lineCount: 1, missingTest: false };
process.stdout.write(formatFixPrompt(collectFixFacts(process.argv[2], process.argv[3], detail, { exportedNames: [], untestable: [], hasBlockedInitializer: false, exportedValues: [] }, [])));
`);
}

function readPromptLimit(copy: string): number {
    const repo = createRepo("// a comment\n");
    // print the prompt that the copy builds for one long comment line
    const script = `${copy}/printPrompt.ts`;
    writePromptPrinterScript(script);
    const result = spawnSync("bun", [script, `${repo}/sample.ts`, repo], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return Number(result.stdout.split("## Long comment lines\n")[1].split("\n")[0].match(/\d+/)![0]);
}

function assertFixPromptShowsTheLimitFromTheSettingsFile(): void {
    const copy = createHooksCopy({ [getWordLimitKey()]: "12" });
    // the number that the prompt asks for is the one where the real report starts to list a comment
    const promptLimit = readPromptLimit(copy);
    assert.deepEqual(listReportedCommentLines(copy, promptLimit - 1), []);
    assert.deepEqual(listReportedCommentLines(copy, promptLimit), [1]);
}

test("test_the_fix_prompt_shows_the_limit_from_the_settings_file", assertFixPromptShowsTheLimitFromTheSettingsFile);

function getBadValues(): [string, object | undefined][] {
    const key = getWordLimitKey();
    return [
        ["key missing", {}],
        ["section missing", undefined],
        ["abc", { [key]: "abc" }],
        ["empty", { [key]: "" }],
        ["0", { [key]: "0" }],
        ["-3", { [key]: "-3" }],
        ["2.5", { [key]: "2.5" }],
    ];
}

function assertBadWordLimitThrowsAndNamesTheKey(limiterValues: object | undefined): void {
    const result = executeStopHook(createHooksCopy(limiterValues), "// a comment\n");
    assert.notEqual(result.status, 0);
    assert.ok(String(result.stderr).includes(getWordLimitKey()), String(result.stderr));
}

function registerBadWordLimitTests(): void {
    for (const [label, limiterValues] of getBadValues()) {
        test(`test_a bad word limit (${label}) throws and names the key`, assertBadWordLimitThrowsAndNamesTheKey.bind(null, limiterValues));
    }
}

describe("bad word limits", registerBadWordLimitTests);
