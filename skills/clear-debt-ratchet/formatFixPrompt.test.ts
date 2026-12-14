// A debt message on a line that is not in the file stops the prompt build.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildEslintPrompt } from "./formatFixPromptTestHelpers.ts";

// Off: a fix prompt lists no message and no line text. The check command prints them.
// test("test_the_trimmed_line_text_of_an_eslint_message_reaches_the_prompt_unchanged", () => {
//     // Line 2 holds a backtick and ${.
//     const prompt = buildEslintPrompt("const a = 1;\n    const b = `x ${a}`;   \n", [2]);
//     assert.ok(prompt.includes(": const b = `x ${a}`;\n"));
// });

// test("test_a_line_text_of_120_characters_stays_whole", () => {
//     const prompt = buildEslintPrompt(`${"y".repeat(120)}\n`, [1]);
//     assert.ok(prompt.includes(`${"y".repeat(120)}\n`));
// });

// test("test_a_line_text_of_121_characters_is_cut_at_120", () => {
//     const prompt = buildEslintPrompt(`    ${"y".repeat(121)}\n`, [1]);
//     assert.ok(prompt.includes(`${"y".repeat(120)}\n`));
//     assert.equal(prompt.includes("y".repeat(121)), false);
// });

// test("test_the_same_message_on_many_lines_gets_the_text_of_each_line", () => {
//     const prompt = buildEslintPrompt("let first: any;\nlet second: any;\n", [1, 2]);
//     assert.ok(prompt.includes("let first: any;"));
//     assert.ok(prompt.includes("let second: any;"));
// });

// test("test_the_line_text_counts_lines_as_eslint_does", () => {
//     // eslint ends a line at U+2028.
//     const prompt = buildEslintPrompt("let first: any;\u{2028}let second: any;\n", [2]);
//     assert.ok(prompt.includes("let second: any;"));
//     assert.equal(prompt.includes("let first: any;"), false);
// });

test("test_an_eslint_message_past_the_end_of_the_file_throws", () => {
    function buildPromptPastTheEnd(): string {
        return buildEslintPrompt("x\n", [9]);
    }
    assert.throws(buildPromptPastTheEnd, /debtRatchetReport/);
});
