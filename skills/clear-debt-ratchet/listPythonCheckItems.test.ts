// Which function each message of a Python file belongs to.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listPythonCheckItems } from "./listPythonCheckItems.ts";
import { createFolder } from "./formatDebtCheckTestHelpers.ts";

test("test_two_messages_of_one_function_share_a_function_key", () => {
    const folder = createFolder({ "sample.py": "def totals():\n    return [n for n in range(2)]\n" });
    const items = listPythonCheckItems(`${folder}/sample.py`, 0);
    assert.equal(items.length, 2);
    assert.ok(items[0].functionKey);
    assert.equal(items[0].functionKey, items[1].functionKey);
});

test("test_a_module_level_message_has_no_function_key", () => {
    const folder = createFolder({ "sample.py": "total = 1\n" });
    const items = listPythonCheckItems(`${folder}/sample.py`, 0);
    assert.equal(items.length, 1);
    assert.equal(items[0].functionKey, undefined);
});
