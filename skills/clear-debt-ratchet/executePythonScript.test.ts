import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { executePythonScript } from "./executePythonScript.ts";
import { RefusedRenameError } from "./refusedRenameError.ts";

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

test("test_a_python_script_that_exits_with_3_throws_a_refusal_with_its_line", () => {
    // a script that refuses on purpose
    const scriptFolder = mkdtempSync(`${tmpdir()}/executePythonScript-`);
    writeFileSync(`${scriptFolder}/refuse.py`, `import sys\n\nprint("no thanks", file=sys.stderr)\nsys.exit(3)\n`);
    // the error is a refusal and its message is the stderr line only
    assert.throws(executePythonScript.bind(null, `${scriptFolder}/refuse.py`, {}), (error: Error) => error instanceof RefusedRenameError && error.message === "no thanks");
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
