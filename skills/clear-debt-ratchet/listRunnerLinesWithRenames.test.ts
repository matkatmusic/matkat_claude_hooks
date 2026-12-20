import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildRenameCommandLine } from "./buildRenameJobLines.ts";
import { listCommandLines } from "./buildRenameJobLinesTestHelpers.ts";
import { listRunnerLinesWithRenames } from "./listRunnerLinesWithRenames.ts";

test("test_a_file_with_an_exported_name_to_rename_gets_the_command_for_that_name", () => {
    const log = { files: {}, total: 0, details: {}, exportedFunctionsToRename: [{ path: "/repo/a.ts", functionName: "get_a" }] };
    const linesByPath = listRunnerLinesWithRenames("/repo", log, ["/repo/a.ts"]);
    assert.deepEqual(listCommandLines(linesByPath["/repo/a.ts"]), [buildRenameCommandLine(import.meta.dirname, "/repo", "/repo/a.ts", "get_a", undefined)]);
});

test("test_a_command_of_another_file_is_not_in_the_lines_of_this_file", () => {
    const entries = [{ path: "/repo/a.ts", functionName: "get_a" }, { path: "/repo/b.ts", functionName: "get_b" }];
    const log = { files: {}, total: 0, details: {}, exportedFunctionsToRename: entries };
    const linesByPath = listRunnerLinesWithRenames("/repo", log, ["/repo/a.ts", "/repo/b.ts"]);
    assert.deepEqual(listCommandLines(linesByPath["/repo/b.ts"]), [buildRenameCommandLine(import.meta.dirname, "/repo", "/repo/b.ts", "get_b", undefined)]);
});

test("test_a_file_with_two_exported_names_to_rename_gets_one_command_for_each", () => {
    const entries = [{ path: "/repo/a.ts", functionName: "get_a" }, { path: "/repo/a.ts", functionName: "get_c" }];
    const log = { files: {}, total: 0, details: {}, exportedFunctionsToRename: entries };
    const linesByPath = listRunnerLinesWithRenames("/repo", log, ["/repo/a.ts"]);
    assert.equal(listCommandLines(linesByPath["/repo/a.ts"]).length, 2);
});

test("test_a_file_with_no_exported_name_to_rename_gets_no_line", () => {
    const log = { files: {}, total: 0, details: {}, exportedFunctionsToRename: [{ path: "/repo/b.ts", functionName: "get_b" }] };
    const linesByPath = listRunnerLinesWithRenames("/repo", log, ["/repo/a.ts"]);
    assert.equal(linesByPath["/repo/a.ts"], undefined);
});

test("test_a_log_with_no_list_of_names_to_rename_gives_no_line", () => {
    const log = { files: {}, total: 0, details: {} };
    const linesByPath = listRunnerLinesWithRenames("/repo", log, ["/repo/a.ts"]);
    assert.deepEqual(linesByPath, {});
});
