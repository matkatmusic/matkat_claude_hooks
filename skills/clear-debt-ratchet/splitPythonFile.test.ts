import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeSplit } from "./splitLongFilesTestHelpers.ts";

test("test_a_long_python_file_is_cut_by_program", async () => {
    const files = { "mod.py": "def first():\n    return 1\n\n\ndef last():\n    return 2\n", "use.py": "from mod import last\n" };
    const { repo, report } = await executeSplit(files, ["mod.py"], 5);
    assert.deepEqual(report, { newFiles: [`${repo}/modPart2.py`], leftFiles: [] });
});

test("test_a_python_file_with_no_safe_cut_stays_for_a_helper", async () => {
    const files = { "mod.py": "STATE = []\n\n\ndef last():\n    return STATE\n" };
    const { repo, report } = await executeSplit(files, ["mod.py"], 3);
    assert.deepEqual(report, { newFiles: [], leftFiles: [`${repo}/mod.py`] });
});
