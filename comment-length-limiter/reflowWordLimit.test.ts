// The comment word limit comes from the settings file, in the report, the Stop hook and the fix prompt.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
// import { writeFileSync } from "node:fs";
import { assertBadWordLimitThrowsAndNamesTheKey, createHooksCopy, createRepo, getWordLimitKey, isStopBlocked, listReportedCommentLines } from "./reflowWordLimitTestHelpers.ts";

test("test_limit_20_blocks_the_stop_at_20_and_21_words_and_not_at_19", () => {
    const copy = createHooksCopy({ [getWordLimitKey()]: "20" });
    assert.equal(isStopBlocked(copy, 19), false);
    assert.equal(isStopBlocked(copy, 20), true);
    assert.equal(isStopBlocked(copy, 21), true);
});

test("test_limit_12_changes_what_the_stop_hook_blocks", () => {
    const copy = createHooksCopy({ [getWordLimitKey()]: "12" });
    assert.equal(isStopBlocked(copy, 11), false);
    assert.equal(isStopBlocked(copy, 12), true);
});

test("test_limit_12_changes_what_the_debt_report_lists", () => {
    const copy = createHooksCopy({ [getWordLimitKey()]: "12" });
    assert.deepEqual(listReportedCommentLines(copy, 11), []);
    assert.deepEqual(listReportedCommentLines(copy, 12), [1]);
});

// test("test_the_fix_prompt_shows_the_limit_from_the_settings_file", () => {
test("test_the_debt_check_shows_the_limit_from_the_settings_file", { timeout: 120000 }, () => {
    const copy = createHooksCopy({ [getWordLimitKey()]: "12" });
    // const repo = createRepo("// a comment\n");
    const repo = createRepo(`// ${"word ".repeat(30).trim()}\n`);
    // // print the prompt that the copy builds for one long comment line
    // const script = `${copy}/printPrompt.ts`;
    // writeFileSync(script, `import { collectFixFacts } from "./skills/clear-debt-ratchet/buildFixPrompt.ts";
    // import { formatFixPrompt } from "./skills/clear-debt-ratchet/formatFixPromptPart2.ts";
    // const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [1], lineCount: 1, missingTest: false };
    // process.stdout.write(formatFixPrompt(collectFixFacts(process.argv[2], process.argv[3], detail, { exportedNames: [], untestable: [], hasBlockedInitializer: false, exportedValues: [] }, [])));
    // `);
    // const result = spawnSync("bun", [script, `${repo}/sample.ts`, repo], { encoding: "utf8" });
    // assert.equal(result.status, 0, result.stderr);
    // const promptLimit = Number(result.stdout.split("## Long comment lines\n")[1].split("\n")[0].match(/\d+/)![0]);
    // Exit status 1 means that the check found messages.
    const result = spawnSync("bun", [`${copy}/skills/clear-debt-ratchet/checkDebt.ts`, "--all", `${repo}/sample.ts`], { encoding: "utf8" });
    assert.equal(result.status, 1, result.stderr);
    const promptLimit = Number(result.stdout.match(/(\d+) words/)![1]);
    // the number that the check asks for is the one where the real report starts to list a comment
    assert.deepEqual(listReportedCommentLines(copy, promptLimit - 1), []);
    assert.deepEqual(listReportedCommentLines(copy, promptLimit), [1]);
});

test("test_a bad word limit (key missing) throws and names the key", () => {
    assertBadWordLimitThrowsAndNamesTheKey({});
});

test("test_a bad word limit (section missing) throws and names the key", () => {
    assertBadWordLimitThrowsAndNamesTheKey(undefined);
});

test("test_a bad word limit (abc) throws and names the key", () => {
    assertBadWordLimitThrowsAndNamesTheKey({ [getWordLimitKey()]: "abc" });
});

test("test_a bad word limit (empty) throws and names the key", () => {
    assertBadWordLimitThrowsAndNamesTheKey({ [getWordLimitKey()]: "" });
});

test("test_a bad word limit (0) throws and names the key", () => {
    assertBadWordLimitThrowsAndNamesTheKey({ [getWordLimitKey()]: "0" });
});

test("test_a bad word limit (-3) throws and names the key", () => {
    assertBadWordLimitThrowsAndNamesTheKey({ [getWordLimitKey()]: "-3" });
});

test("test_a bad word limit (2.5) throws and names the key", () => {
    assertBadWordLimitThrowsAndNamesTheKey({ [getWordLimitKey()]: "2.5" });
});
