import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeNameJobCheck, getPythonNestedBad, getTypeScriptNestedBad } from "./checkJobSplitTestHelpers.ts";

// The picks of a name job apply later, for a nested function too.
test("test_checkJob_passes_a_bad_name_inside_a_function_that_the_job_picks", { timeout: 120000 }, () => {
    assert.equal(executeNameJobCheck({ "a.ts": getTypeScriptNestedBad() }, "a.ts"), "");
    assert.equal(executeNameJobCheck({ "a.py": getPythonNestedBad() }, "a.py"), "");
});

// test("test_checkJob_fails_a_typescript_function_inside_a_function_with_a_bad_name", { timeout: 120000 }, () => {
//     assert.match(executeNameJobCheck({ "a.ts": getTypeScriptNestedBad() }, "a.ts"), /^a\.ts: Function names need a verb.* \(.+\)$/m);
// });

// test("test_checkJob_fails_a_python_function_inside_a_function_with_a_bad_name", { timeout: 120000 }, () => {
//     assert.match(executeNameJobCheck({ "a.py": getPythonNestedBad() }, "a.py"), /^a\.py: Function names need a verb.* \(.+\)$/m);
// });

test("test_checkJob_passes_a_function_inside_a_function_with_a_good_name", { timeout: 120000 }, () => {
    assert.equal(executeNameJobCheck({ "a.ts": getTypeScriptNestedBad().replaceAll("helper_thing", "getHelper") }, "a.ts"), "");
    assert.equal(executeNameJobCheck({ "a.py": getPythonNestedBad().replaceAll("helper_thing", "getHelper") }, "a.py"), "");
});

test("test_checkJob_passes_a_bad_name_that_the_job_picks", { timeout: 120000 }, () => {
    assert.equal(executeNameJobCheck({ "a.ts": "export function helper_thing(): number {\n    return 1;\n}\n" }, "a.ts"), "");
    assert.equal(executeNameJobCheck({ "a.py": "def helper_thing():\n    return 1\n" }, "a.py"), "");
});

// test("test_checkJob_passes_a_bad_name_inside_a_function_of_another_file", { timeout: 120000 }, () => {
//     const files = { "a.py": "def get_one():\n    return 1\n", "test_a.py": "from a import get_one\n\n\ndef test_get_one():\n    def helper_thing():\n        return get_one()\n    assert helper_thing() == 1\n" };
//     assert.equal(executeNameJobCheck(files, "a.py"), "");
//     // The same name fails when its file is the job file, so the pass above proves the file limit.
//     assert.match(executeNameJobCheck(files, "test_a.py"), /^test_a\.py: Function names need a verb/m);
// });
