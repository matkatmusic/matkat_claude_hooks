import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeCommandLine } from "./executeCommandLine.ts";
import { createArgsFolder, listArgumentsOfRun } from "./commandArgsTestHelpers.ts";

test("test_an_arg_line_is_one_argument_with_its_spaces", () => {
    const folder = createArgsFolder();
    assert.deepEqual(listArgumentsOfRun(folder, "bun args.ts", ["two words"]), ["two words"]);
});

test("test_an_arg_line_with_a_leading_dash_is_one_argument", () => {
    const folder = createArgsFolder();
    assert.deepEqual(listArgumentsOfRun(folder, "bun args.ts", ["--test", "a  b"]), ["--test", "a  b"]);
});

test("test_the_arg_lines_come_after_the_words_of_the_run_line", () => {
    const folder = createArgsFolder();
    assert.deepEqual(listArgumentsOfRun(folder, "bun args.ts one two", ["three four"]), ["one", "two", "three four"]);
});

test("test_a_saved_value_in_an_arg_line_is_filled_as_one_argument", () => {
    const folder = createArgsFolder();
    assert.deepEqual(listArgumentsOfRun(folder, "bun args.ts", ["--folder={repoFolder}"], { repoFolder: ["/a b"] }), ["--folder=/a b"]);
});

test("test_a_saved_list_in_an_arg_line_is_one_argument_with_line_breaks", () => {
    const folder = createArgsFolder();
    assert.deepEqual(listArgumentsOfRun(folder, "bun args.ts", ["{items}"], { items: ["a", "b"] }), ["a\nb"]);
});

test("test_an_arg_line_with_shell_characters_stays_data", () => {
    const folder = createArgsFolder();
    const argLines = ["a;b", "c|d", "$(echo x)", "`echo y`", "e>f", "g&h"];
    assert.deepEqual(listArgumentsOfRun(folder, "bun args.ts", argLines), argLines);
});

test("test_an_arg_line_with_a_saved_value_that_has_no_value_throws", () => {
    const folder = createArgsFolder();
    assert.throws(executeCommandLine.bind(null, "bun args.ts", {}, folder, 5, ["{missing}"]), /no saved value named missing/);
});

test("test_the_error_of_a_failing_command_shows_an_argument_with_spaces_in_quotes", () => {
    const folder = createArgsFolder();
    assert.throws(executeCommandLine.bind(null, "bun fails.ts", {}, folder, 5, ["two words", "one"]), /exit code 3: bun fails.ts 'two words' one/);
});

test("test_a_run_line_with_no_arg_lines_runs_as_before", () => {
    const folder = createArgsFolder();
    assert.deepEqual(executeCommandLine("bun lines.ts one two", {}, folder, 5), ["one", "two"]);
});
