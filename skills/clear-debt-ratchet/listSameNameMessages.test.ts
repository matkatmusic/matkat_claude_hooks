// Which of two test files gets the message about a shared test name.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listSameNameMessages } from "./listSameNameMessages.ts";
import { createFolder } from "./formatDebtCheckTestHelpers.ts";

test("test_the_later_test_file_gets_the_message", () => {
    const folder = createFolder({ "test_one.py": "def test_same():\n    assert True\n", "test_two.py": "def test_same():\n    assert True\n" });
    const messages = listSameNameMessages(`${folder}/test_two.py`, folder);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].line, 1);
});

test("test_the_later_typescript_test_file_gets_the_message", () => {
    const text = "import { test } from \"node:test\";\ntest(\"same\", () => {});\n";
    const folder = createFolder({ "one.test.ts": text, "two.test.ts": text });
    const messages = listSameNameMessages(`${folder}/two.test.ts`, folder);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].line, 2);
});

test("test_the_first_test_file_gets_no_message", () => {
    const folder = createFolder({ "test_one.py": "def test_same():\n    assert True\n", "test_two.py": "def test_same():\n    assert True\n" });
    assert.deepEqual(listSameNameMessages(`${folder}/test_one.py`, folder), []);
});
