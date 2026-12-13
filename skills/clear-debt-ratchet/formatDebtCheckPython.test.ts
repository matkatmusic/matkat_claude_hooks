// The check command and the check lines of a fix prompt for a Python source file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getDebtCheckCommand } from "./formatDebtCheck.ts";

test("test_getDebtCheckCommand_uses_the_python_check_for_a_python_source", () => {
    // call with a .py source and its test path
    const command = getDebtCheckCommand(["/p/a.py", "/p/test_a.py"]);
    // assert the command runs checkPythonDebt.ts and holds no eslint path
    assert.match(command, /checkPythonDebt\.ts" "\/p\/a\.py" "\/p\/test_a\.py"$/);
    assert.doesNotMatch(command, /eslint/);
});
