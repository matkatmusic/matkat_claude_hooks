import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildRenameCommandLine, buildRenameJobLines, buildRenameWordLines } from "./buildRenameJobLines.ts";
import { listCommandLines, listShellArguments } from "./buildRenameJobLinesTestHelpers.ts";

test("test_a_command_line_names_the_repo_folder_the_skill_program_the_file_and_both_names", () => {
    const line = buildRenameCommandLine("/skill", "/repo", "/repo/a.ts", "get_x", "getX");
    assert.deepEqual(listShellArguments(line), ["--cwd=/repo", "/skill/renameExportedFunction.ts", "/repo/a.ts", "get_x", "getX"]);
});

test("test_a_command_line_with_spaces_in_every_path_gives_the_shell_five_arguments", () => {
    const line = buildRenameCommandLine("/my skill", "/my repo", "/my repo/a b.ts", "get_x", "getX");
    assert.deepEqual(listShellArguments(line), ["--cwd=/my repo", "/my skill/renameExportedFunction.ts", "/my repo/a b.ts", "get_x", "getX"]);
});

test("test_a_command_line_with_no_new_name_ends_with_NEW_NAME", () => {
    const line = buildRenameCommandLine("/skill", "/repo", "/repo/a.ts", "get_x", undefined);
    assert.deepEqual(listShellArguments(line).slice(-2), ["get_x", "NEW_NAME"]);
});

test("test_the_job_lines_hold_one_command_for_each_entry_in_the_order_of_the_entries", () => {
    const entries = [{ path: "/repo/a.ts", functionName: "get_a" }, { path: "/repo/b.py", functionName: "get_b" }];
    const commandLines = listCommandLines(buildRenameJobLines("/skill", "/repo", entries));
    assert.deepEqual(commandLines, [buildRenameCommandLine("/skill", "/repo", "/repo/a.ts", "get_a", undefined), buildRenameCommandLine("/skill", "/repo", "/repo/b.py", "get_b", undefined)]);
});

test("test_the_job_lines_are_the_words_before_the_commands_then_the_commands_then_the_words_after", () => {
    const entries = [{ path: "/repo/a.ts", functionName: "get_a", newName: "getA" }];
    const words = buildRenameWordLines("/skill", "/repo");
    const expected = [...words.before, buildRenameCommandLine("/skill", "/repo", "/repo/a.ts", "get_a", "getA"), ...words.after];
    assert.deepEqual(buildRenameJobLines("/skill", "/repo", entries), expected);
});

test("test_the_word_lines_hold_no_command", () => {
    const words = buildRenameWordLines("/skill", "/repo");
    assert.deepEqual(listCommandLines([...words.before, ...words.after]), []);
});
