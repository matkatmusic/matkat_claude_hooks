import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listSplitFilePaths } from "./listSplitFiles.ts";
import { createLogOfFiles } from "./listDebtItemsTestHelpers.ts";

test("test_a_file_over_the_limit_is_a_file_to_split", () => {
    const log = createLogOfFiles([{ path: "/r/a.py", lineCount: 856 }, { path: "/r/b.py", lineCount: 20, missingTest: true }]);
    assert.deepEqual(listSplitFilePaths(log, 150), ["/r/a.py"]);
});

test("test_a_file_at_the_limit_is_not_a_file_to_split", () => {
    const log = createLogOfFiles([{ path: "/r/a.py", lineCount: 150 }]);
    assert.deepEqual(listSplitFilePaths(log, 150), []);
});

test("test_a_log_of_file_name_items_gives_no_file_to_split", () => {
    const messages = [{ line: 1, column: 1, message: 'The filename "a_b.ts" does not match the naming rule.' }];
    const log = createLogOfFiles([{ path: "/r/a_b.ts", lineCount: 300, messages }], true);
    assert.deepEqual(listSplitFilePaths(log, 150), []);
});
