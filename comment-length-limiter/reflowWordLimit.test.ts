// The comment word limit comes from the settings file, in the report, the Stop hook and the fix prompt.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

const HOOKS_ROOT = resolve(import.meta.dirname, "..");
const KEY = "CLAUDE_HOOKS_REFLOW_WORD_LIMIT";
const REPORT_SETTINGS = JSON.parse(readFileSync(`${HOOKS_ROOT}/dispatcher/dispatch.json`, "utf8")).values.debtRatchet;

function makeWords(count: number): string {
    return Array(count).fill("word").join(" ");
}

// A copy of the hook code with its own settings file, so no test reads or changes the real settings.
function createHooksCopy(limiterValues: object | undefined): string {
    const copy = realpathSync(mkdtempSync(`${tmpdir()}/word limit hooks-`));
    for (const folder of ["comment-length-limiter", "shared", "debt-ratchet", "skills/clear-debt-ratchet"])
        cpSync(`${HOOKS_ROOT}/${folder}`, `${copy}/${folder}`, { recursive: true });
    symlinkSync(`${HOOKS_ROOT}/node_modules`, `${copy}/node_modules`);
    mkdirSync(`${copy}/dispatcher`);
    const values = { debtRatchet: { ...REPORT_SETTINGS, CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR: `${copy}/ledger` }, commentLengthLimiter: limiterValues };
    writeFileSync(`${copy}/dispatcher/dispatch.json`, JSON.stringify({ enablements: {}, values }));
    return copy;
}

function createRepo(text: string): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/word limit repo-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    writeFileSync(`${repo}/sample.ts`, text);
    return repo;
}

function runStopHook(copy: string, text: string): ReturnType<typeof spawnSync> {
    const repo = createRepo(text);
    writeFileSync(`${repo}/stop-session.json`, JSON.stringify({ editedFiles: [`${repo}/sample.ts`] }));
    const input = {
        hook_event_name: "Stop", session_id: "stop-session", transcript_path: "/t/stop-session.jsonl",
        settings: { CLAUDE_HOOKS_SESSION_STATE_DIR: repo, CLAUDE_HOOKS_REFLOW_MAX_REWRITES: "2" },
    };
    return spawnSync("bun", [`${copy}/comment-length-limiter/commentLengthLimiter.ts`], { input: JSON.stringify(input), env: { ...process.env, HOME: repo }, encoding: "utf8" });
}

function isStopBlocked(copy: string, wordCount: number): boolean {
    const result = runStopHook(copy, `// ${makeWords(wordCount)}\n`);
    assert.equal(result.status, 0, String(result.stderr));
    return String(result.stdout).includes(`"decision":"block"`);
}

function listReportedCommentLines(copy: string, wordCount: number): number[] {
    const repo = createRepo(`// ${makeWords(wordCount)}\n`);
    const result = spawnSync("bun", [`${copy}/debt-ratchet/debtRatchetReport.ts`], { cwd: repo, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    const logPath = result.stdout.match(/Debt log written: (.*)/)![1];
    return JSON.parse(readFileSync(logPath, "utf8")).details[`${repo}/sample.ts`].longCommentLines;
}

test("test_limit_20_blocks_the_stop_at_20_and_21_words_and_not_at_19", () => {
    const copy = createHooksCopy({ [KEY]: "20" });
    assert.equal(isStopBlocked(copy, 19), false);
    assert.equal(isStopBlocked(copy, 20), true);
    assert.equal(isStopBlocked(copy, 21), true);
});

test("test_limit_12_changes_what_the_stop_hook_blocks", () => {
    const copy = createHooksCopy({ [KEY]: "12" });
    assert.equal(isStopBlocked(copy, 11), false);
    assert.equal(isStopBlocked(copy, 12), true);
});

test("test_limit_12_changes_what_the_debt_report_lists", () => {
    const copy = createHooksCopy({ [KEY]: "12" });
    assert.deepEqual(listReportedCommentLines(copy, 11), []);
    assert.deepEqual(listReportedCommentLines(copy, 12), [1]);
});

test("test_the_fix_prompt_shows_the_limit_from_the_settings_file", () => {
    const copy = createHooksCopy({ [KEY]: "12" });
    const repo = createRepo("// a comment\n");
    // print the prompt that the copy builds for one long comment line
    const script = `${copy}/printPrompt.ts`;
    writeFileSync(script, `import { collectFixFacts, formatFixPrompt } from "./skills/clear-debt-ratchet/buildFixPrompt.ts";
const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [1], lineCount: 1, missingTest: false };
process.stdout.write(formatFixPrompt(collectFixFacts(process.argv[2], process.argv[3], detail, { exportedNames: [], untestable: [], hasBlockedInitializer: false })));
`);
    const result = spawnSync("bun", [script, `${repo}/sample.ts`, repo], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    // the number that the prompt asks for is the one where the real report starts to list a comment
    const promptLimit = Number(result.stdout.split("## Long comment lines\n")[1].split("\n")[0].match(/\d+/)![0]);
    assert.deepEqual(listReportedCommentLines(copy, promptLimit - 1), []);
    assert.deepEqual(listReportedCommentLines(copy, promptLimit), [1]);
});

const BAD_VALUES: [string, object | undefined][] = [
    ["key missing", {}],
    ["section missing", undefined],
    ["abc", { [KEY]: "abc" }],
    ["empty", { [KEY]: "" }],
    ["0", { [KEY]: "0" }],
    ["-3", { [KEY]: "-3" }],
    ["2.5", { [KEY]: "2.5" }],
];

for (const [label, limiterValues] of BAD_VALUES) {
    test(`test_a bad word limit (${label}) throws and names the key`, () => {
        const result = runStopHook(createHooksCopy(limiterValues), "// a comment\n");
        assert.notEqual(result.status, 0);
        assert.ok(String(result.stderr).includes(KEY), String(result.stderr));
    });
}
