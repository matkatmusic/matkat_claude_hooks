import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { formatEditedFileLines, formatLoopSection, formatNewTestSection } from "./formatFixPrompt.ts";
import { formatConditionSection, formatEditedFileLines, formatInlineFunctionSection, formatLoopSection, formatNewTestSection } from "./formatFixPrompt.ts";
import { formatFixPrompt } from "./formatFixPromptPart2.ts";
import { getPythonTestKeepLines, getPythonTestRuleLines, getPythonTopLevelRuleLines, listPythonTestHelperLines } from "./formatPythonFixSections.ts";
// import { createFixFacts } from "./formatPythonFixSectionsTestHelpers.ts";
import { collectFactsOfMessage, createFixFacts } from "./formatPythonFixSectionsTestHelpers.ts";

test("test_the_fix_prompt_holds_the_conditions_section_only_for_a_condition_debt", () => {
    const prompt = formatFixPrompt(createFixFacts({ hasConditionMessage: true }));
    assert.ok(prompt.includes("## Conditions"));
    assert.ok(!prompt.includes("## Inline functions"));
});

test("test_the_fix_prompt_holds_the_inline_section_only_for_an_inline_function_debt", () => {
    const prompt = formatFixPrompt(createFixFacts({ hasInlineFunctionMessage: true }));
    assert.ok(prompt.includes("## Inline functions"));
    assert.ok(!prompt.includes("## Conditions"));
});

test("test_the_fix_prompt_holds_both_sections_for_both_debts", () => {
    const prompt = formatFixPrompt(createFixFacts({ hasConditionMessage: true, hasInlineFunctionMessage: true }));
    assert.ok(prompt.includes("## Conditions"));
    assert.ok(prompt.includes("## Inline functions"));
});

test("test_the_fix_prompt_holds_no_section_without_these_debts", () => {
    const prompt = formatFixPrompt(createFixFacts({}));
    assert.ok(!prompt.includes("## Conditions"));
    assert.ok(!prompt.includes("## Inline functions"));
});

test("test_the_condition_section_is_the_same_for_python_and_typescript", () => {
    const pythonSection = formatConditionSection(createFixFacts({ hasConditionMessage: true }));
    const typescriptSection = formatConditionSection(createFixFacts({ sourcePath: "/repo/a.ts", hasConditionMessage: true }));
    assert.deepEqual(pythonSection, typescriptSection);
});

test("test_the_inline_section_of_a_python_file_differs_from_the_typescript_one", () => {
    const pythonSection = formatInlineFunctionSection(createFixFacts({ hasInlineFunctionMessage: true }));
    const typescriptSection = formatInlineFunctionSection(createFixFacts({ sourcePath: "/repo/a.ts", hasInlineFunctionMessage: true }));
    assert.notDeepEqual(pythonSection, typescriptSection);
});

test("test_the_check_messages_set_the_condition_fact", () => {
    assert.ok(collectFactsOfMessage("a.py", "Put the condition in a named variable before the if.").hasConditionMessage);
    assert.ok(collectFactsOfMessage("a.ts", "Put the condition in a named const before the if or while.").hasConditionMessage);
});

test("test_the_check_message_sets_the_inline_function_fact", () => {
    assert.ok(collectFactsOfMessage("a.py", "Pass a named function, not an inline one.").hasInlineFunctionMessage);
    assert.ok(collectFactsOfMessage("a.ts", "Pass a named function, not an inline one.").hasInlineFunctionMessage);
});

test("test_no_loop_lines_without_a_for_loop_message", () => {
    // facts with hasArrayCallMessage false give no loop section
    assert.deepEqual(formatLoopSection(createFixFacts({ hasArrayCallMessage: false })), []);
});

test("test_no_python_test_rules_for_a_typescript_file", () => {
    assert.deepEqual(getPythonTestRuleLines(createFixFacts({ sourcePath: "/repo/a.ts" })), []);
});

test("test_no_top_level_lines_for_a_typescript_file", () => {
    assert.deepEqual(getPythonTopLevelRuleLines(createFixFacts({ sourcePath: "/repo/a.ts" })), []);
});

test("test_the_fix_prompt_of_a_python_file_holds_the_test_keep_line", () => {
    const facts = createFixFacts({});
    const keepLines = getPythonTestKeepLines(facts);
    assert.ok(keepLines.length > 0);
    assert.ok(formatFixPrompt(facts).includes(keepLines.join("\n")));
});

test("test_a_helper_may_edit_the_test_helper_file_of_a_python_file", () => {
    const facts = createFixFacts({ sourcePath: "/repo/getA.py", testPath: "/repo/tests/test_getA.py" });
    assert.ok(formatEditedFileLines(facts).includes("- /repo/tests/getATestHelpers.py"));
});

test("test_a_python_file_with_no_new_test_gets_no_test_helper_file", () => {
    const facts = createFixFacts({ isNewTestFile: false });
    assert.deepEqual(listPythonTestHelperLines(facts), []);
});

test("test_the_new_test_section_of_a_python_file_holds_the_python_test_rules", () => {
    const facts = createFixFacts({});
    const rules = getPythonTestRuleLines(facts);
    assert.ok(rules.length > 0);
    // the rules are data here, not prompt wording
    const section = formatNewTestSection(facts).join("\n");
    assert.ok(section.includes(rules.join("\n")));
});

test("test_the_loop_section_of_a_python_file_differs_from_the_typescript_one", () => {
    const pythonSection = formatLoopSection(createFixFacts({ hasArrayCallMessage: true }));
    const typescriptSection = formatLoopSection(createFixFacts({ sourcePath: "/repo/a.ts", hasArrayCallMessage: true }));
    assert.notDeepEqual(pythonSection, typescriptSection);
});

test("test_the_fix_prompt_of_a_python_file_holds_the_top_level_section", () => {
    const facts = createFixFacts({});
    const section = getPythonTopLevelRuleLines(facts);
    assert.ok(section.length > 0);
    assert.ok(formatFixPrompt(facts).includes(section.join("\n")));
});
