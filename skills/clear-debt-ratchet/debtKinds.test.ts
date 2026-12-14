// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { DebtKind, getDebtKindOfMessage } from "./debtKinds.ts";
import { listTestFileMessages } from "./debtPhases.ts";

test("test_each_message_prefix_gives_its_debt_kind", () => {
    assert.equal(getDebtKindOfMessage('The filename "bad_name.ts" does not match the "CAMEL_CASE" pattern'), DebtKind.FileName);
    assert.equal(getDebtKindOfMessage('The filename "test_my.tool.py" does not match the "CAMEL_CASE" pattern'), DebtKind.FileName);
    for (const message of listTestFileMessages())
        assert.equal(getDebtKindOfMessage(message), DebtKind.TestForm);
    assert.equal(getDebtKindOfMessage("Function names need a verb from FUNCTION_VERBS in the eslint.config.js of the debt-ratchet folder."), DebtKind.FunctionName);
    assert.equal(getDebtKindOfMessage("Function 'runAll' has too many lines (30). Maximum allowed is 15."), DebtKind.LongFunction);
    assert.equal(getDebtKindOfMessage("Arrow function has too many lines (16). Maximum allowed is 15."), DebtKind.LongFunction);
    assert.equal(getDebtKindOfMessage("No global variables: move the value into a function."), DebtKind.GlobalVariable);
});

// TypeError comes only from the type and load checks, so a parsing error is other debt.
test("test_a_parsing_error_and_an_unknown_message_are_other_debt", () => {
    assert.equal(getDebtKindOfMessage("Parsing error: Expression expected."), DebtKind.Other);
    assert.equal(getDebtKindOfMessage("Use a for loop."), DebtKind.Other);
});
