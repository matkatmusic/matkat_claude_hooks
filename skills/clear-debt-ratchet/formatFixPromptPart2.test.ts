import assert from "node:assert/strict";
import { test } from "node:test";
import { collectFixFacts } from "./buildFixPrompt.ts";
import { formatFixPrompt } from "./formatFixPromptPart2.ts";
import { createRepo, createDetail, createSourceFacts } from "./formatFixPromptTestHelpers.ts";
import { createFixFacts } from "./formatPythonFixSectionsTestHelpers.ts";

// Off: a fix helper must resolve a flagged exported name, see exportedFunctionsToName.test.ts.

// Off: a fix prompt lists no message. The check command prints each one with its line and column.
// test("test_each_eslint_message_reaches_the_prompt_with_line_and_column", () => {
//     // A line past the end now throws, so the file needs 3 lines.
//     const repo = createRepo({ "a.ts": "x\nx\nx\n" });
//     const detail = createDetail({ eslintMessages: [{ line: 3, column: 7, message: "Unexpected any." }] });
//     const prompt = formatFixPrompt(collectFixFacts(`${repo}/a.ts`, repo, detail, createSourceFacts({}), []));
//     assert.ok(prompt.includes("line 3, column 7: Unexpected any."));
//     assert.ok(prompt.includes(`${repo}/a.ts`));
// });

test("test_a_picks_prompt_of_a_python_file_gives_no_test_run_order", () => {
    const prompt = formatFixPrompt(createFixFacts({ asksForPicks: true }));
    assert.equal(prompt.includes("run that test file alone"), false);
});

test("test_a_picks_prompt_of_a_python_test_file_gives_no_test_run_order", () => {
    const prompt = formatFixPrompt(createFixFacts({ asksForPicks: true, sourcePath: "/repo/test_a.py" }));
    assert.equal(prompt.includes("run that test file alone"), false);
});

test("test_a_picks_prompt_of_a_typescript_file_keeps_the_test_run_order", () => {
    const prompt = formatFixPrompt(createFixFacts({ asksForPicks: true, sourcePath: "/repo/a.ts" }));
    assert.equal(prompt.includes("run that test file alone"), true);
});

test("test_a_prompt_without_picks_of_a_python_file_keeps_the_test_run_order", () => {
    const prompt = formatFixPrompt(createFixFacts({}));
    assert.equal(prompt.includes("run that test file alone"), true);
});

test("test_long_comment_lines_are_read_from_the_file_unchanged", () => {
    // Line 2 holds a backtick and ${.
    const repo = createRepo({ "a.ts": "const a = 1;\n// uses `x` and ${y}\n" });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, createDetail({ longCommentLines: [2] }), createSourceFacts({}), []);
    assert.deepEqual(facts.longLines, [{ line: 2, text: "// uses `x` and ${y}" }]);
    // The prompt lists no comment line: the check command prints them.
    // assert.ok(formatFixPrompt(facts).includes("// uses `x` and ${y}"));
    assert.equal(formatFixPrompt(facts).includes("// uses `x` and ${y}"), false);
});
