import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { executePythonScript } from "./executePythonScript.ts";

test("test_the_answer_of_a_python_script_is_parsed", () => {
    // write a script to a temp folder that echoes stdin JSON
    const scriptFolder = mkdtempSync(`${tmpdir()}/executePythonScript-`);
    writeFileSync(`${scriptFolder}/echo.py`, "import sys\n\nprint(sys.stdin.read())\n");
    // run it from another working folder: the test runs outside the temp folder
    const answer = executePythonScript(`${scriptFolder}/echo.py`, { names: ["a"] });
    // the answer equals the input
    assert.deepEqual(answer, { names: ["a"] });
    rmSync(scriptFolder, { recursive: true });
});

test("test_a_failed_python_script_throws_its_error_text", () => {
    // a script that raises
    const scriptFolder = mkdtempSync(`${tmpdir()}/executePythonScript-`);
    writeFileSync(`${scriptFolder}/broken.py`, `raise ValueError("the script broke")\n`);
    // assert.throws matches the raised text
    assert.throws(executePythonScript.bind(null, `${scriptFolder}/broken.py`, {}), /the script broke/);
    rmSync(scriptFolder, { recursive: true });
});
