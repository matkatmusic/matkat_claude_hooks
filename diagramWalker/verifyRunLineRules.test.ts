import { test } from "node:test";
import { strict as assert } from "node:assert";
import { assertHasLine } from "./verifyTestHelpers.ts";
import { listProblemsOfAgentThenCommand, listProblemsOfCommandNote } from "./verifyRunLineTestHelpers.ts";
import { buildPromptNote } from "./walkDiagramTestHelpers.ts";

test("test_a_run_line_with_a_runner_and_an_existing_source_file_passes", () => {
    assert.deepEqual(listProblemsOfCommandNote("run: bun make.ts<br/>limit: 5"), []);
});

test("test_a_run_line_with_words_after_the_source_file_passes", () => {
    assert.deepEqual(listProblemsOfCommandNote("run: bun make.ts one {repoFolder}<br/>limit: 5"), []);
});

test("test_a_full_path_to_an_existing_source_file_passes", () => {
    assert.deepEqual(listProblemsOfCommandNote(`run: bun ${import.meta.dirname}/walkDiagram.ts<br/>limit: 5`), []);
});

test("test_a_runner_with_a_character_that_is_not_allowed_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: ba=sh make.ts<br/>limit: 5"), "B_RUN: the first word of the run: line must hold only letters, digits and . _ - /");
});

test("test_a_source_file_that_does_not_exist_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: bun other.ts<br/>limit: 5"), "B_RUN: the second word of the run: line must be a source file that exists: other.ts");
});

test("test_a_source_file_that_is_a_folder_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: bun sub<br/>limit: 5"), "B_RUN: the second word of the run: line must be a source file that exists: sub");
});

test("test_bash_dash_c_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: bash -c make.ts<br/>limit: 5"), "B_RUN: the second word of the run: line must be a source file that exists: -c");
});

test("test_bun_dash_e_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: bun -e make.ts<br/>limit: 5"), "B_RUN: the second word of the run: line must be a source file that exists: -e");
});

test("test_bun_run_and_a_file_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: bun run make.ts<br/>limit: 5"), "B_RUN: the second word of the run: line must be a source file that exists: run");
});

test("test_bun_test_and_a_file_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: bun test make.ts<br/>limit: 5"), "B_RUN: the second word of the run: line must be a source file that exists: test");
});

test("test_a_run_line_with_only_a_runner_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: bun<br/>limit: 5"), "B_RUN: the run: line needs a source file after the runner");
});

test("test_a_saved_value_in_the_runner_word_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: {repoFolder} make.ts<br/>limit: 5"), "B_RUN: the first word of the run: line must hold only letters, digits and . _ - /");
});

test("test_a_saved_value_in_the_source_file_word_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: bun {repoFolder}<br/>limit: 5"), "B_RUN: the second word of the run: line must be a source file that exists: {repoFolder}");
});

test("test_a_semicolon_in_the_run_line_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: bun make.ts ; ls<br/>limit: 5"), "B_RUN: the run: line has the character ;: a Command block starts one program");
});

test("test_an_ampersand_in_the_run_line_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: bun make.ts && ls<br/>limit: 5"), "B_RUN: the run: line has the character &: a Command block starts one program");
});

test("test_a_pipe_in_the_run_line_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: bun make.ts | ls<br/>limit: 5"), "B_RUN: the run: line has the character |: a Command block starts one program");
});

test("test_a_less_than_sign_in_the_run_line_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: bun make.ts < in<br/>limit: 5"), "B_RUN: the run: line has the character <: a Command block starts one program");
});

test("test_a_greater_than_sign_in_the_run_line_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: bun make.ts > out<br/>limit: 5"), "B_RUN: the run: line has the character >: a Command block starts one program");
});

test("test_a_backtick_in_the_run_line_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: bun make.ts `ls`<br/>limit: 5"), "B_RUN: the run: line has the character `: a Command block starts one program");
});

test("test_dollar_and_open_parenthesis_in_the_run_line_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: bun make.ts $(ls)<br/>limit: 5"), "B_RUN: the run: line has the character $(: a Command block starts one program");
});

test("test_a_dollar_sign_with_no_parenthesis_in_the_run_line_is_not_a_problem", () => {
    assert.deepEqual(listProblemsOfCommandNote("run: bun make.ts $HOME<br/>limit: 5"), []);
});

test("test_characters_that_the_run_line_refuses_are_not_a_problem_in_an_arg_line", () => {
    assert.deepEqual(listProblemsOfCommandNote("run: bun make.ts<br/>arg: a;b | c && $(d) `e` <f> g<br/>limit: 5"), []);
});

test("test_an_arg_line_with_no_text_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: bun make.ts<br/>arg:<br/>limit: 5"), "B_RUN: an arg: line needs text");
});

test("test_an_arg_line_on_a_block_that_is_not_a_command_block_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote(`${buildPromptNote("Work")}<br/>arg: one`, ["make.ts"], "Agent-task"), "B_RUN: the class Agent-task does not allow the keyword arg:");
});

test("test_an_arg_off_line_on_a_block_that_is_not_a_command_block_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote(`${buildPromptNote("Work")}<br/>arg-off: one`, ["make.ts"], "Agent-task"), "B_RUN: the class Agent-task does not allow the keyword arg-off:");
});

test("test_an_arg_line_on_a_command_block_with_no_run_line_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("arg: one<br/>limit: 5"), "B_RUN: the class Command needs a run: line");
});

test("test_a_saved_value_in_an_arg_line_that_has_no_value_is_a_problem", () => {
    assertHasLine(listProblemsOfCommandNote("run: bun make.ts<br/>arg: {nothing}<br/>limit: 5"), "B_RUN: {nothing} has no value on every path that leads to this block");
});

test("test_a_saved_value_in_an_arg_off_line_is_not_checked", () => {
    assert.deepEqual(listProblemsOfCommandNote("run: bun make.ts<br/>arg-off: {nothing}<br/>limit: 5"), []);
});

test("test_a_saved_value_of_an_agent_task_that_only_an_arg_line_uses_passes", () => {
    assert.deepEqual(listProblemsOfAgentThenCommand("run: bun make.ts<br/>arg: {fixedList}<br/>limit: 5"), []);
});

test("test_a_saved_value_of_an_agent_task_that_only_an_arg_off_line_uses_is_a_problem", () => {
    assertHasLine(listProblemsOfAgentThenCommand("run: bun make.ts<br/>arg-off: {fixedList}<br/>limit: 5"), "B_FIX: the saves: name fixedList is not a {saved value name} in the run: line of B_RUN");
});
