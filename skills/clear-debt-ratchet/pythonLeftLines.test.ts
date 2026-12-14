/* Turned off: S_TURN_OFF_OLD turned off the code that this file tests.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { LapActionName } from "./lapAction.ts";
import { listPythonTestLines } from "./pythonLeftLines.ts";
import { createPythonLog } from "./pythonLeftLinesTestHelpers.ts";

test("test_a_fix_lap_lists_the_tracer_line_for_an_untested_python_file", () => {
    const lines = listPythonTestLines(LapActionName.Fix, createPythonLog(true), ["a.py"]);
    assert.deepEqual(lines, ["left for you: no script traces Python calls. Check that no new Python test starts tmux, claude, a network call or a live model."]);
});

test("test_a_fix_lap_with_a_tested_python_file_has_no_line", () => {
    assert.deepEqual(listPythonTestLines(LapActionName.Fix, createPythonLog(false), ["a.py"]), []);
});
*/
