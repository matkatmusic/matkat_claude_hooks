// The test file form message of a Python test file is testForm debt.
import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { listTestFormLines } from "./debtPhases.ts";
import { DebtKind, getDebtKindOfMessage } from "./debtKinds.ts";
import { countPythonMessages } from "../../debt-ratchet/debtPython.ts";
import { writePythonSample } from "../../debt-ratchet/debtPythonFixTestHelpers.ts";

// listTestFormLines is turned off: debtKinds.ts gives the kind now.
// test("test_a_python_test_file_message_is_a_test_form_line", () => {
//     // the text equals the message of countPythonMessages
//     const sample = writePythonSample("test_sample.py", "def getOne():\n    return 1\n");
//     const { eslintMessages } = countPythonMessages(sample.filePath, sample.folder);
//     // a debt log with the Python message gives one test form line
//     const detail = { eslintLines: [1], eslintMessages, longCommentLines: [], lineCount: 2, missingTest: false };
//     const formLines = listTestFormLines({ files: {}, total: 1, details: { "/r/test_sample.py": detail } });
//     assert.deepEqual(formLines, [`/r/test_sample.py:1: ${eslintMessages[0].message}`]);
// });

test("test_a_python_test_file_message_is_test_form_debt", () => {
    // the message comes from the real Python check
    const sample = writePythonSample("test_sample.py", "def getOne():\n    return 1\n");
    const { eslintMessages } = countPythonMessages(sample.filePath, sample.folder);
    assert.equal(getDebtKindOfMessage(eslintMessages[0].message), DebtKind.TestForm);
});
