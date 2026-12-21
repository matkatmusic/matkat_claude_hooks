// The facts of one fix prompt are computed by code, and each fact reaches the prompt text.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { collectFixFacts } from "./buildFixPrompt.ts";
import { formatFixPrompt } from "./formatFixPromptPart2.ts";
import { BlockReason } from "./sourceFacts.ts";
import { assertImportWorkMeansNoFunctionToTest, createDetail, createRepo, createSourceFacts } from "./buildFixPromptTestHelpers.ts";

test("test_a_verb_message_gives_the_real_verb_list_and_the_exported_names", () => {
    const verbMessage = "Function names need a verb from FUNCTION_VERBS in the eslint.config.js of the debt-ratchet folder.";
    const repo = createRepo({ "a.ts": "x\n" });
    const detail = createDetail({ eslintMessages: [{ line: 1, column: 1, message: verbMessage }] });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, detail, createSourceFacts({ exportedNames: ["oldName"] }), []);
    assert.ok(facts.verbs.includes("compute"));
    assert.deepEqual(facts.exportedNames, ["oldName"]);
    const prompt = formatFixPrompt(facts);
    assert.ok(prompt.includes(facts.verbs.join(", ")));
    // The prompt lists no kept name: the check command flags the bad names.
    // assert.ok(prompt.includes("oldName"));
    assert.equal(prompt.includes("oldName"), false);
});

test("test_without_a_verb_message_there_is_no_verb_list", () => {
    const repo = createRepo({ "a.ts": "x\n" });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, createDetail({}), createSourceFacts({ exportedNames: ["oldName"] }), []);
    assert.deepEqual(facts.verbs, []);
    assert.deepEqual(facts.exportedNames, []);
});

test("test_a_long_comment_line_past_the_end_of_the_file_throws", () => {
    const repo = createRepo({ "a.ts": "x\n" });
    const collectPastEnd = collectFixFacts.bind(null, `${repo}/a.ts`, repo, createDetail({ longCommentLines: [9] }), createSourceFacts({}), []);
    assert.throws(collectPastEnd, /debtRatchetReport/);
});

test("test_exports_are_split_into_functions_to_test_and_functions_with_no_test", () => {
    const repo = createRepo({ "a.ts": "x\n" });
    const untestable = [{ functionName: "startPane", reason: BlockReason.Blocked }];
    const sourceFacts = createSourceFacts({ exportedNames: ["addNumbers", "startPane"], untestable });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, createDetail({ missingTest: true }), sourceFacts, []);
    assert.deepEqual(facts.functionsToTest, ["addNumbers"]);
    assert.deepEqual(facts.untestable, untestable);
    const prompt = formatFixPrompt(facts);
    assert.ok(prompt.includes("- addNumbers"));
    assert.ok(prompt.includes("// - startPane"));
});

test("test_the_top_level_code_message_means_import_work_and_no_function_to_test", () => {
    const importWorkMessage = "Write code inside functions. The top level allows only imports, exports, type, interface, enum, function and class declarations, and one `if (import.meta.main) { main(); }` block.";
    assertImportWorkMeansNoFunctionToTest({ eslintMessages: [{ line: 1, column: 1, message: importWorkMessage }] }, {});
});

test("test_a_blocked_top_level_initializer_means_import_work_and_no_function_to_test", () => {
    assertImportWorkMeansNoFunctionToTest({}, { hasBlockedInitializer: true });
});

test("test_a_log_without_eslint_messages_throws", () => {
    const repo = createRepo({ "a.ts": "x\n" });
    const detail = createDetail({ eslintMessages: undefined });
    const collectWithoutMessages = collectFixFacts.bind(null, `${repo}/a.ts`, repo, detail, createSourceFacts({}), []);
    assert.throws(collectWithoutMessages, /debtRatchetReport/);
});

test("test_fix_facts_hold_exported_value_names", () => {
    // The file exports two values, and a debt message sits on the first value only.
    const repo = createRepo({ "a.ts": "x\nx\n" });
    const exportedValues = [{ name: "LIMIT", firstLine: 1, lastLine: 1 }, { name: "NAME", firstLine: 2, lastLine: 2 }];
    const detail = createDetail({ eslintMessages: [{ line: 1, column: 1, message: "debt" }] });
    const facts = collectFixFacts(`${repo}/a.ts`, repo, detail, createSourceFacts({ exportedValues }), []);
    // The facts keep the ban only for the value with no debt.
    assert.deepEqual(facts.exportedValueNames, ["NAME"]);
});

function collectMissingTestFacts(files: Record<string, string>, sourceFile: string): ReturnType<typeof collectFixFacts> {
    const repo = createRepo(files);
    const sourceFacts = createSourceFacts({ exportedNames: ["getA"] });
    return collectFixFacts(`${repo}/${sourceFile}`, repo, createDetail({ missingTest: true }), sourceFacts, []);
}

// test("test_python_split_test_files_mean_no_new_test_file", () => {
//     const facts = collectMissingTestFacts({ "foo.py": "x\n", "test_fooBar.py": "x\n", "test_fooBaz.py": "x\n" }, "foo.py");
//     assert.equal(facts.isNewTestFile, false);
//     assert.deepEqual(facts.functionsToTest, []);
// });
test("test_python_split_test_files_do_not_count_as_the_test_file", () => {
    const facts = collectMissingTestFacts({ "foo.py": "x\n", "test_fooBar.py": "x\n", "test_fooBaz.py": "x\n" }, "foo.py");
    assert.equal(facts.isNewTestFile, true);
    assert.deepEqual(facts.functionsToTest, ["getA"]);
});

// test("test_typescript_split_test_files_mean_no_new_test_file", () => {
//     const facts = collectMissingTestFacts({ "foo.ts": "x\n", "fooBar.test.ts": "x\n" }, "foo.ts");
//     assert.equal(facts.isNewTestFile, false);
//     assert.deepEqual(facts.functionsToTest, []);
// });
test("test_typescript_split_test_files_do_not_count_as_the_test_file", () => {
    const facts = collectMissingTestFacts({ "foo.ts": "x\n", "fooBar.test.ts": "x\n" }, "foo.ts");
    assert.equal(facts.isNewTestFile, true);
    assert.deepEqual(facts.functionsToTest, ["getA"]);
});

test("test_python_test_files_with_a_digit_or_lowercase_letter_after_the_stem_are_not_split_files", () => {
    const facts = collectMissingTestFacts({ "foo.py": "x\n", "test_foo2.py": "x\n", "test_food.py": "x\n" }, "foo.py");
    assert.equal(facts.isNewTestFile, true);
    assert.deepEqual(facts.functionsToTest, ["getA"]);
});

test("test_typescript_test_files_with_a_digit_or_lowercase_letter_after_the_stem_are_not_split_files", () => {
    const facts = collectMissingTestFacts({ "foo.ts": "x\n", "foo2.test.ts": "x\n", "food.test.ts": "x\n" }, "foo.ts");
    assert.equal(facts.isNewTestFile, true);
    assert.deepEqual(facts.functionsToTest, ["getA"]);
});

test("test_a_split_test_file_in_another_folder_is_not_a_split_file", () => {
    const facts = collectMissingTestFacts({ "foo.py": "x\n", "other/test_fooBar.py": "x\n" }, "foo.py");
    assert.equal(facts.isNewTestFile, true);
});

test("test_a_source_with_no_test_files_keeps_the_new_test_file", () => {
    const facts = collectMissingTestFacts({ "foo.py": "x\n" }, "foo.py");
    assert.equal(facts.isNewTestFile, true);
    assert.deepEqual(facts.functionsToTest, ["getA"]);
});
