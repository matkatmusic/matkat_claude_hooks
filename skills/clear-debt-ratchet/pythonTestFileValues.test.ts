// A Python test file gets no value job: a fix helper gets its messages. A helper file keeps its value job.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createDetail, createRepo } from "./buildFixPromptTestHelpers.ts";
import { collectFixFacts } from "./buildFixPrompt.ts";
import { listExportedValueJobs } from "./exportedValueJobs.ts";
import { collectSourceFacts } from "./writePromptFiles.ts";

test("test_a_python_test_file_gets_no_value_job_and_keeps_its_messages", () => {
    // a test file with a top-level value and a message on that line
    const repo = createRepo({ "test_a.py": "LIMIT = 5\n" });
    const detail = createDetail({ eslintMessages: [{ line: 1, column: 1, message: "A test file holds only imports and test_ functions." }] });
    const log = { files: { "test_a.py": 1 }, total: 1, details: { "test_a.py": detail } };
    const factsByPath = collectSourceFacts(repo, log, ["test_a.py"]);
    // no value job
    assert.deepEqual(listExportedValueJobs(repo, log, factsByPath, new Map()), []);
    // the fix prompt facts keep the message
    const facts = collectFixFacts(`${repo}/test_a.py`, repo, detail, factsByPath.get(`${repo}/test_a.py`), []);
    assert.equal(facts.eslintMessages.length, 1);
});

test("test_a_python_test_helper_file_keeps_its_value_job", () => {
    const repo = createRepo({ "aTestHelpers.py": "# test-helpers\nLIMIT = 5\n" });
    const detail = createDetail({ eslintMessages: [{ line: 2, column: 1, message: "No global variables." }] });
    const log = { files: { "aTestHelpers.py": 1 }, total: 1, details: { "aTestHelpers.py": detail } };
    const jobs = listExportedValueJobs(repo, log, collectSourceFacts(repo, log, ["aTestHelpers.py"]), new Map());
    assert.equal(jobs.length, 1);
});
