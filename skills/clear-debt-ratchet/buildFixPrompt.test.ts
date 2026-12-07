// The facts of one fix prompt are computed by code, and each fact reaches the prompt text.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname } from "node:path";
import { collectFixFacts, formatFixPrompt } from "./buildFixPrompt.ts";
import { BlockReason, type SourceFacts } from "./sourceFacts.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { applyReflowToSource, listOverCapLines, readWordLimit } from "../../comment-length-limiter/reflowComments.ts";

type Detail = DebtLog["details"][string];

const VERB_MESSAGE = "Function names need a verb from FUNCTION_VERBS in the eslint.config.js of the debt-ratchet folder.";
const IMPORT_WORK_MESSAGE = "Write code inside functions. The top level allows only imports, exports, type, interface, enum, function and class declarations, and one `if (import.meta.main) { main(); }` block.";

function createRepo(files: Record<string, string>): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/fix prompt-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(`${repo}/${path}`), { recursive: true });
        writeFileSync(`${repo}/${path}`, text);
    }
    return repo;
}

function makeDetail(values: Partial<Detail>): Detail {
    return { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 10, missingTest: false, ...values };
}

function makeSourceFacts(values: Partial<SourceFacts>): SourceFacts {
    return { exportedNames: [], untestable: [], hasBlockedInitializer: false, ...values };
}

test("test_each_eslint_message_reaches_the_prompt_with_line_and_column", () => {
    // const repo = createRepo({ "a.ts": "x\n" });
    // A line past the end now throws, so the file needs 3 lines.
    const repo = createRepo({ "a.ts": "x\nx\nx\n" });
    const detail = makeDetail({ eslintMessages: [{ line: 3, column: 7, message: "Unexpected any." }] });
    const prompt = formatFixPrompt(collectFixFacts(`${repo}/a.ts`, repo, detail, makeSourceFacts({})));
    assert.ok(prompt.includes("line 3, column 7: Unexpected any."));
    assert.ok(prompt.includes(`${repo}/a.ts`));
});

// The facts and the prompt of a file with one eslint message on each given line.
function buildEslintPrompt(fileText: string, lineNumbers: number[]): string {
    const repo = createRepo({ "a.ts": fileText });
    const eslintMessages = [];
    for (const line of lineNumbers)
        eslintMessages.push({ line, column: 1, message: "Unexpected any." });
    return formatFixPrompt(collectFixFacts(`${repo}/a.ts`, repo, makeDetail({ eslintMessages }), makeSourceFacts({})));
}

test("test_the_trimmed_line_text_of_an_eslint_message_reaches_the_prompt_unchanged", () => {
    // Line 2 holds a backtick and ${.
    const prompt = buildEslintPrompt("const a = 1;\n    const b = `x ${a}`;   \n", [2]);
    assert.ok(prompt.includes(": const b = `x ${a}`;\n"));
});

test("test_a_line_text_of_120_characters_stays_whole", () => {
    const prompt = buildEslintPrompt(`${"y".repeat(120)}\n`, [1]);
    assert.ok(prompt.includes(`${"y".repeat(120)}\n`));
});

test("test_a_line_text_of_121_characters_is_cut_at_120", () => {
    const prompt = buildEslintPrompt(`    ${"y".repeat(121)}\n`, [1]);
    assert.ok(prompt.includes(`${"y".repeat(120)}\n`));
    assert.equal(prompt.includes("y".repeat(121)), false);
});

test("test_the_same_message_on_many_lines_gets_the_text_of_each_line", () => {
    const prompt = buildEslintPrompt("let first: any;\nlet second: any;\n", [1, 2]);
    assert.ok(prompt.includes("let first: any;"));
    assert.ok(prompt.includes("let second: any;"));
});

test("test_the_line_text_counts_lines_as_eslint_does", () => {
    // eslint ends a line at U+2028.
    const prompt = buildEslintPrompt("let first: any;\u{2028}let second: any;\n", [2]);
    assert.ok(prompt.includes("let second: any;"));
    assert.equal(prompt.includes("let first: any;"), false);
});

test("test_an_eslint_message_past_the_end_of_the_file_throws", () => {
    assert.throws(() => buildEslintPrompt("x\n", [9]), /debtRatchetReport/);
});

test("test_a_verb_message_gives_the_real_verb_list_and_the_exported_names", () => {
    const repo = createRepo({ "a.ts": "x\n" });
    const detail = makeDetail({ eslintMessages: [{ line: 1, column: 1, message: VERB_MESSAGE }] });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, detail, makeSourceFacts({ exportedNames: ["oldName"] }));
    assert.ok(facts.verbs.includes("compute"));
    assert.deepEqual(facts.exportedNames, ["oldName"]);
    const prompt = formatFixPrompt(facts);
    assert.ok(prompt.includes(facts.verbs.join(", ")));
    assert.ok(prompt.includes("oldName"));
});

test("test_without_a_verb_message_there_is_no_verb_list", () => {
    const repo = createRepo({ "a.ts": "x\n" });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, makeDetail({}), makeSourceFacts({ exportedNames: ["oldName"] }));
    assert.deepEqual(facts.verbs, []);
    assert.deepEqual(facts.exportedNames, []);
});

test("test_long_comment_lines_are_read_from_the_file_unchanged", () => {
    // Line 2 holds a backtick and ${.
    const repo = createRepo({ "a.ts": "const a = 1;\n// uses `x` and ${y}\n" });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, makeDetail({ longCommentLines: [2] }), makeSourceFacts({}));
    assert.deepEqual(facts.longLines, [{ line: 2, text: "// uses `x` and ${y}" }]);
    assert.ok(formatFixPrompt(facts).includes("// uses `x` and ${y}"));
});

// The line numbers that the debt report lists: the report joins the file first, then checks it.
function listFlaggedCommentLines(source: string): number[] {
    const joined = applyReflowToSource(source, "a.ts").text;
    const { runs } = applyReflowToSource(joined, "a.ts");
    return listOverCapLines({ path: "a.ts", runs }).lines;
}

function makeWords(count: number): string {
    return Array(count).fill("word").join(" ");
}

test("test_a_long_comment_cut_to_one_line_under_the_limit_is_not_flagged", () => {
    // a comment of as many words as the limit is flagged
    assert.deepEqual(listFlaggedCommentLines(`// ${makeWords(readWordLimit())}\n`), [1]);
    // the same comment cut to one word less on one line is not flagged
    assert.deepEqual(listFlaggedCommentLines(`// ${makeWords(readWordLimit() - 1)}\n`), []);
});

test("test_a_long_comment_split_into_two_neighbor_lines_is_flagged_again", () => {
    // each line is short, but the join makes one line over the limit
    const halfLine = `// ${makeWords(Math.ceil(readWordLimit() / 2))}\n`;
    assert.deepEqual(listFlaggedCommentLines(`${halfLine}${halfLine}`), [1]);
    // an empty comment line between them does not stop the join
    assert.deepEqual(listFlaggedCommentLines(`${halfLine}//\n${halfLine}`), [1]);
});

test("test_a_long_comment_line_past_the_end_of_the_file_throws", () => {
    const repo = createRepo({ "a.ts": "x\n" });
    assert.throws(() => collectFixFacts(`${repo}/a.ts`, repo, makeDetail({ longCommentLines: [9] }), makeSourceFacts({})), /debtRatchetReport/);
});

test("test_a_missing_test_gets_the_absolute_test_ts_path", () => {
    const repo = createRepo({ "sub/a.ts": "x\n" });
    const facts = collectFixFacts(`${repo}/sub/a.ts`, repo, makeDetail({ missingTest: true }), makeSourceFacts({}));
    assert.equal(facts.testPath, `${repo}/sub/a.test.ts`);
    assert.equal(facts.isNewTestFile, true);
});

test("test_a_file_that_claude_plugin_test_covers_gets_a_spec_ts_path", () => {
    const packageJson = JSON.stringify({ scripts: { "test:mods": "x &&~/.local/bin/claude plugin test mine/mod" } });
    const repo = createRepo({ "package.json": packageJson, "mine/mod/lib/a.ts": "x\n", "other/b.ts": "x\n" });
    const detail = makeDetail({ missingTest: true });
    assert.equal(collectFixFacts(`${repo}/mine/mod/lib/a.ts`, repo, detail, makeSourceFacts({})).testPath, `${repo}/mine/mod/lib/a.spec.ts`);
    assert.equal(collectFixFacts(`${repo}/other/b.ts`, repo, detail, makeSourceFacts({})).testPath, `${repo}/other/b.test.ts`);
});

test("test_an_existing_test_in_the_root_tests_folder_is_the_test_path", () => {
    const repo = createRepo({ "sub/a.ts": "x\n", "tests/a.test.ts": "x\n" });
    const facts = collectFixFacts(`${repo}/sub/a.ts`, repo, makeDetail({}), makeSourceFacts({}));
    assert.equal(facts.testPath, `${repo}/tests/a.test.ts`);
    assert.equal(facts.isNewTestFile, false);
});

test("test_a_css_file_has_no_test_path_and_no_function_lists", () => {
    const repo = createRepo({ "a.css": "a {}\n" });
    const facts = collectFixFacts(`${repo}/a.css`, repo, makeDetail({}), undefined);
    assert.equal(facts.testPath, undefined);
    assert.deepEqual(facts.functionsToTest, []);
    assert.deepEqual(facts.untestable, []);
});

test("test_exports_are_split_into_functions_to_test_and_functions_with_no_test", () => {
    const repo = createRepo({ "a.ts": "x\n" });
    const untestable = [{ functionName: "startPane", reason: BlockReason.Blocked }];
    const sourceFacts = makeSourceFacts({ exportedNames: ["addNumbers", "startPane"], untestable });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, makeDetail({ missingTest: true }), sourceFacts);
    assert.deepEqual(facts.functionsToTest, ["addNumbers"]);
    assert.deepEqual(facts.untestable, untestable);
    const prompt = formatFixPrompt(facts);
    assert.ok(prompt.includes("- addNumbers"));
    assert.ok(prompt.includes("// - startPane"));
});

for (const [caseName, detailValues, sourceValues] of [
    ["the_top_level_code_message", { eslintMessages: [{ line: 1, column: 1, message: IMPORT_WORK_MESSAGE }] }, {}],
    ["a_blocked_top_level_initializer", {}, { hasBlockedInitializer: true }],
] as const) {
    test(`test_${caseName}_means_import_work_and_no_function_to_test`, () => {
        const repo = createRepo({ "a.ts": "x\n" });
        const detail = makeDetail({ missingTest: true, ...detailValues } as Partial<Detail>);
        const sourceFacts = makeSourceFacts({ exportedNames: ["addNumbers"], ...sourceValues });
        const facts = collectFixFacts(`${repo}/a.ts`, repo, detail, sourceFacts);
        assert.equal(facts.hasImportWork, true);
        assert.deepEqual(facts.functionsToTest, []);
        assert.equal(formatFixPrompt(facts).includes("- addNumbers"), false);
    });
}

test("test_a_log_without_eslint_messages_throws", () => {
    const repo = createRepo({ "a.ts": "x\n" });
    const detail = makeDetail({ eslintMessages: undefined });
    assert.throws(() => collectFixFacts(`${repo}/a.ts`, repo, detail, makeSourceFacts({})), /debtRatchetReport/);
});
