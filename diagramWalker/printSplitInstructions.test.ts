import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildSplitJobLines } from "../skills/clear-debt-ratchet/buildSplitJobLines.ts";
import { listSplitInstructionLines } from "./printSplitInstructions.ts";
import { createLogOfFiles } from "./listDebtItemsTestHelpers.ts";

test("test_the_lines_are_the_split_job_lines_of_the_skill_for_one_long_file", () => {
    const log = createLogOfFiles([{ path: "/r/a.py", lineCount: 856 }]);
    assert.deepEqual(listSplitInstructionLines(log, 150), buildSplitJobLines("/r/a.py", "150"));
});

test("test_two_long_files_give_the_split_job_lines_of_each_file_in_turn", () => {
    const log = createLogOfFiles([{ path: "/r/a.py", lineCount: 856 }, { path: "/r/b.ts", lineCount: 400 }]);
    const expectedLines = [...buildSplitJobLines("/r/a.py", "150"), ...buildSplitJobLines("/r/b.ts", "150")];
    assert.deepEqual(listSplitInstructionLines(log, 150), expectedLines);
});

test("test_no_long_file_gives_no_line", () => {
    const log = createLogOfFiles([{ path: "/r/a.py", lineCount: 20 }]);
    assert.deepEqual(listSplitInstructionLines(log, 150), []);
});
