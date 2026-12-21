// The prompt writer follows the debt check: only the exact test file name counts as the test of a file.
import { test } from "node:test";
import { assertPromptHasNoNewTestSection, assertPromptNamesNewTest, getDebtMessages, getPluginTestPackage, writePromptsOfMissingTest } from "./writePromptFilesMissingTestHelpers.ts";

test("test_a_python_file_with_a_voices_test_file_still_gets_the_new_test_file", () => {
    const run = writePromptsOfMissingTest({ "test_fooVoices.py": "x\n" }, "foo.py");
    assertPromptNamesNewTest(run, "test_foo.py");
});

test("test_a_python_file_with_a_part_test_file_still_gets_the_new_test_file", () => {
    const run = writePromptsOfMissingTest({ "test_fooPart2.py": "x\n" }, "foo.py");
    assertPromptNamesNewTest(run, "test_foo.py");
});

test("test_a_python_file_whose_name_starts_another_file_name_gets_the_new_test_file", () => {
    const run = writePromptsOfMissingTest({ "fooBar.py": "x\n", "test_fooBar.py": "x\n" }, "foo.py");
    assertPromptNamesNewTest(run, "test_foo.py");
});

test("test_a_typescript_file_with_a_voices_test_file_still_gets_the_new_test_file", () => {
    const run = writePromptsOfMissingTest({ "fooVoices.test.ts": "x\n" }, "foo.ts");
    assertPromptNamesNewTest(run, "foo.test.ts");
});

test("test_a_typescript_file_with_a_part_test_file_still_gets_the_new_test_file", () => {
    const run = writePromptsOfMissingTest({ "fooPart2.test.ts": "x\n" }, "foo.ts");
    assertPromptNamesNewTest(run, "foo.test.ts");
});

test("test_a_typescript_file_whose_name_starts_another_file_name_gets_the_new_test_file", () => {
    const run = writePromptsOfMissingTest({ "fooBar.ts": "x\n", "fooBar.test.ts": "x\n" }, "foo.ts");
    assertPromptNamesNewTest(run, "foo.test.ts");
});

test("test_a_typescript_file_with_a_voices_spec_file_still_gets_the_new_spec_file", () => {
    const run = writePromptsOfMissingTest({ ...getPluginTestPackage(), "fooVoices.spec.ts": "x\n" }, "foo.ts");
    assertPromptNamesNewTest(run, "foo.spec.ts");
});

test("test_a_python_file_with_a_missing_test_and_one_other_item_gets_the_new_test_file", () => {
    const run = writePromptsOfMissingTest({ "test_fooVoices.py": "x\n" }, "foo.py", false, { eslintMessages: getDebtMessages() });
    assertPromptNamesNewTest(run, "test_foo.py");
});

test("test_a_typescript_file_with_a_missing_test_and_one_other_item_gets_the_new_test_file", () => {
    const run = writePromptsOfMissingTest({ "fooVoices.test.ts": "x\n" }, "foo.ts", false, { eslintMessages: getDebtMessages() });
    assertPromptNamesNewTest(run, "foo.test.ts");
});

test("test_a_python_file_with_the_exact_test_file_and_a_voices_test_file_gets_no_new_test_section", () => {
    const run = writePromptsOfMissingTest({ "test_foo.py": "x\n", "test_fooVoices.py": "x\n" }, "foo.py", false, { missingTest: false, eslintMessages: getDebtMessages() });
    assertPromptHasNoNewTestSection(run);
});

test("test_a_typescript_file_with_the_exact_test_file_gets_no_new_test_section", () => {
    const run = writePromptsOfMissingTest({ "foo.test.ts": "x\n" }, "foo.ts", false, { missingTest: false, eslintMessages: getDebtMessages() });
    assertPromptHasNoNewTestSection(run);
});

test("test_a_python_test_file_gets_no_new_test_section", () => {
    const run = writePromptsOfMissingTest({}, "test_foo.py", false, { missingTest: false, eslintMessages: getDebtMessages() });
    assertPromptHasNoNewTestSection(run);
});

test("test_a_typescript_test_file_gets_no_new_test_section", () => {
    const run = writePromptsOfMissingTest({}, "foo.test.ts", false, { missingTest: false, eslintMessages: getDebtMessages() });
    assertPromptHasNoNewTestSection(run);
});

test("test_a_python_part_file_with_no_test_gets_its_own_exact_test_file", () => {
    const run = writePromptsOfMissingTest({ "foo.py": "x\n", "test_foo.py": "x\n" }, "fooPart2.py");
    assertPromptNamesNewTest(run, "test_fooPart2.py");
});

test("test_the_picks_form_gives_the_new_test_file_for_a_python_file_with_a_voices_test_file", () => {
    const run = writePromptsOfMissingTest({ "test_fooVoices.py": "x\n" }, "foo.py", true);
    assertPromptNamesNewTest(run, "test_foo.py");
});

test("test_the_picks_form_gives_the_new_test_file_for_a_python_file_whose_name_starts_another_file_name", () => {
    const run = writePromptsOfMissingTest({ "fooBar.py": "x\n", "test_fooBar.py": "x\n" }, "foo.py", true);
    assertPromptNamesNewTest(run, "test_foo.py");
});
