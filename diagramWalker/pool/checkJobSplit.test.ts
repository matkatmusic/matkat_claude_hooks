import { test } from "node:test";
import { strict as assert } from "node:assert";
import { symlinkSync } from "node:fs";
import { join } from "node:path";
import { createCommittedRepo, createSplitJob, getBrokenPart, getOneSource, readCheckOutput, writeFiles } from "./checkJobSplitTestHelpers.ts";
import { storeJobs } from "./checkJobTestHelpers.ts";

test("test_checkJob_checks_the_new_source_file_and_test_file_of_a_python_split", { timeout: 120000 }, () => {
    const repo = createCommittedRepo({ "a.py": getOneSource() });
    storeJobs(repo, createSplitJob(repo, "a.py"));
    writeFiles(repo, { "a.py": "from part import get_two\n\n\ndef get_one():\n    return get_two()\n", "part.py": getBrokenPart(), "test_part.py": "from part import get_two\n\n\ndef test_get_two():\n    assert get_two() == 2\n" });
    const output = readCheckOutput(repo);
    assert.match(output, /^part\.py: .*missing_name/m);
    assert.match(output, /^test_part\.py: test_get_two$/m);
});

test("test_checkJob_checks_the_new_source_file_of_a_typescript_split", { timeout: 120000 }, () => {
    const repo = createCommittedRepo({ "a.ts": "export const ONE = 1;\n" });
    storeJobs(repo, createSplitJob(repo, "a.ts"));
    writeFiles(repo, { "a.ts": "export { TWO } from \"./part.ts\";\n", "part.ts": "export const TWO = ;\n" });
    assert.match(readCheckOutput(repo), /^part\.ts: This file does not parse/m);
});

test("test_checkJob_does_not_check_the_new_files_of_another_open_split", { timeout: 120000 }, () => {
    const repo = createCommittedRepo({ "a.py": getOneSource(), "b.py": getOneSource() });
    storeJobs(repo, createSplitJob(repo, "a.py"), createSplitJob(repo, "b.py", "walk2"));
    writeFiles(repo, { "a.py": "from partA import get_two\n", "partA.py": getBrokenPart(), "b.py": "from partB import get_two\n", "partB.py": getBrokenPart(), "alone.py": getBrokenPart() });
    const output = readCheckOutput(repo);
    assert.match(output, /^partA\.py: /m);
    assert.doesNotMatch(output, /partB|alone/);
});

test("test_checkJob_checks_a_new_file_when_the_job_path_goes_through_a_link", { timeout: 120000 }, () => {
    const repo = createCommittedRepo({ "a.py": getOneSource() });
    const link = `${repo}-link`;
    symlinkSync(repo, link);
    const job = createSplitJob(repo, "a.py");
    job.filePath = join(link, "a.py");
    storeJobs(repo, job);
    writeFiles(repo, { "a.py": "from part import get_two\n", "part.py": getBrokenPart() });
    assert.match(readCheckOutput(repo), /^part\.py: .*missing_name/m);
});
