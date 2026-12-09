// Each line text of a fix prompt fact reaches the prompt text.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname } from "node:path";
import { collectFixFacts } from "./buildFixPrompt.ts";
import { formatFixPrompt } from "./formatFixPrompt.ts";
import type { SourceFacts } from "./sourceFacts.ts";
import type { DebtLog } from "./orderDebtFixes.ts";

type Detail = DebtLog["details"][string];

function createRepo(files: Record<string, string>): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/fix prompt-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(`${repo}/${path}`), { recursive: true });
        writeFileSync(`${repo}/${path}`, text);
    }
    return repo;
}

function createDetail(values: Partial<Detail>): Detail {
    return { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 10, missingTest: false, ...values };
}

function createSourceFacts(values: Partial<SourceFacts>): SourceFacts {
    return { exportedNames: [], untestable: [], hasBlockedInitializer: false, exportedValues: [], ...values };
}

// The facts and the prompt of a file with one eslint message on each given line.
function buildEslintPrompt(fileText: string, lineNumbers: number[]): string {
    const repo = createRepo({ "a.ts": fileText });
    const eslintMessages = [];
    for (const line of lineNumbers)
        eslintMessages.push({ line, column: 1, message: "Unexpected any." });
    return formatFixPrompt(collectFixFacts(`${repo}/a.ts`, repo, createDetail({ eslintMessages }), createSourceFacts({}), []));
}

function assertEachEslintMessageReachesThePromptWithLineAndColumn(): void {
    // A line past the end now throws, so the file needs 3 lines.
    const repo = createRepo({ "a.ts": "x\nx\nx\n" });
    const detail = createDetail({ eslintMessages: [{ line: 3, column: 7, message: "Unexpected any." }] });
    const prompt = formatFixPrompt(collectFixFacts(`${repo}/a.ts`, repo, detail, createSourceFacts({}), []));
    assert.ok(prompt.includes("line 3, column 7: Unexpected any."));
    assert.ok(prompt.includes(`${repo}/a.ts`));
}

function assertTheTrimmedLineTextOfAnEslintMessageReachesThePromptUnchanged(): void {
    // Line 2 holds a backtick and ${.
    const prompt = buildEslintPrompt("const a = 1;\n    const b = `x ${a}`;   \n", [2]);
    assert.ok(prompt.includes(": const b = `x ${a}`;\n"));
}

function assertALineTextOf120CharactersStaysWhole(): void {
    const prompt = buildEslintPrompt(`${"y".repeat(120)}\n`, [1]);
    assert.ok(prompt.includes(`${"y".repeat(120)}\n`));
}

function assertALineTextOf121CharactersIsCutAt120(): void {
    const prompt = buildEslintPrompt(`    ${"y".repeat(121)}\n`, [1]);
    assert.ok(prompt.includes(`${"y".repeat(120)}\n`));
    assert.equal(prompt.includes("y".repeat(121)), false);
}

function assertTheSameMessageOnManyLinesGetsTheTextOfEachLine(): void {
    const prompt = buildEslintPrompt("let first: any;\nlet second: any;\n", [1, 2]);
    assert.ok(prompt.includes("let first: any;"));
    assert.ok(prompt.includes("let second: any;"));
}

function assertTheLineTextCountsLinesAsEslintDoes(): void {
    // eslint ends a line at U+2028.
    const prompt = buildEslintPrompt("let first: any;\u{2028}let second: any;\n", [2]);
    assert.ok(prompt.includes("let second: any;"));
    assert.equal(prompt.includes("let first: any;"), false);
}

function assertAnEslintMessagePastTheEndOfTheFileThrows(): void {
    function buildPromptPastTheEnd(): string {
        return buildEslintPrompt("x\n", [9]);
    }
    assert.throws(buildPromptPastTheEnd, /debtRatchetReport/);
}

function assertLongCommentLinesAreReadFromTheFileUnchanged(): void {
    // Line 2 holds a backtick and ${.
    const repo = createRepo({ "a.ts": "const a = 1;\n// uses `x` and ${y}\n" });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, createDetail({ longCommentLines: [2] }), createSourceFacts({}), []);
    assert.deepEqual(facts.longLines, [{ line: 2, text: "// uses `x` and ${y}" }]);
    assert.ok(formatFixPrompt(facts).includes("// uses `x` and ${y}"));
}

// Off: a fix helper must resolve a flagged exported name, see exportedFunctionsToName.test.ts.
// function assertAnExportedFunctionWithABadNameStaysBanned(): void {
//     // Setup: a verb message in a file with one exported function.
//     const repo = createRepo({ "a.ts": "x\n" });
//     const eslintMessages = [{ line: 1, column: 1, message: "Function names need a verb from FUNCTION_VERBS." }];
//     const facts = collectFixFacts(`${repo}/a.ts`, repo, createDetail({ eslintMessages }),
//         createSourceFacts({ exportedNames: ["thing"] }));
//     // Verification: the name is banned, and no fact asks the helper for a new name.
//     assert.deepEqual(facts.exportedNames, ["thing"]);
//     assert.equal("exportedFunctionsToName" in facts, false);
// }
//
// test("test_an_exported_function_with_a_bad_name_stays_banned", assertAnExportedFunctionWithABadNameStaysBanned);

test("test_each_eslint_message_reaches_the_prompt_with_line_and_column", assertEachEslintMessageReachesThePromptWithLineAndColumn);

test("test_the_trimmed_line_text_of_an_eslint_message_reaches_the_prompt_unchanged", assertTheTrimmedLineTextOfAnEslintMessageReachesThePromptUnchanged);

test("test_a_line_text_of_120_characters_stays_whole", assertALineTextOf120CharactersStaysWhole);

test("test_a_line_text_of_121_characters_is_cut_at_120", assertALineTextOf121CharactersIsCutAt120);

test("test_the_same_message_on_many_lines_gets_the_text_of_each_line", assertTheSameMessageOnManyLinesGetsTheTextOfEachLine);

test("test_the_line_text_counts_lines_as_eslint_does", assertTheLineTextCountsLinesAsEslintDoes);

test("test_an_eslint_message_past_the_end_of_the_file_throws", assertAnEslintMessagePastTheEndOfTheFileThrows);

test("test_long_comment_lines_are_read_from_the_file_unchanged", assertLongCommentLinesAreReadFromTheFileUnchanged);
