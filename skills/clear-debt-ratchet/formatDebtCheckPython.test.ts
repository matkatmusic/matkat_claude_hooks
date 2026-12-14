// The check command and the check lines of a fix prompt for a Python source file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { DebtKind } from "./debtKinds.ts";
import { getDebtCheckCommand } from "./formatDebtCheck.ts";

test("test_getDebtCheckCommand_uses_the_python_check_for_a_python_source", () => {
    // call with a .py source and its test path
    const command = getDebtCheckCommand(["/p/a.py", "/p/test_a.py"]);
    // assert the command runs checkDebt.ts and holds no eslint path
    assert.match(command, /checkDebt\.ts" "\/p\/a\.py" "\/p\/test_a\.py"$/);
    assert.doesNotMatch(command, /eslint/);
});

test("test_getDebtCheckCommand_uses_the_one_check_for_each_other_source_kind", () => {
    assert.match(getDebtCheckCommand(["/p/a.ts", "/p/a.test.ts"]), /checkDebt\.ts" "\/p\/a\.ts" "\/p\/a\.test\.ts"$/);
    assert.match(getDebtCheckCommand(["/p/a.css"]), /checkDebt\.ts" "\/p\/a\.css"$/);
    assert.match(getDebtCheckCommand(["/p/a.html"], DebtKind.TestForm), /checkDebt\.ts" --kind testForm "\/p\/a\.html"$/);
});
