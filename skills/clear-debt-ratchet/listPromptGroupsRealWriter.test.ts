import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listPromptGroups } from "./listPromptGroups.ts";
import { parsePromptGroupText, writePromptsOfPythonFileAndItsTestFile, writePromptsOfTwoPythonFiles } from "./listPromptGroupsRealWriterTestHelpers.ts";

test("test_a_python_file_and_its_test_file_written_by_the_real_writer_give_one_group", () => {
    const { repo, promptPaths } = writePromptsOfPythonFileAndItsTestFile();
    assert.equal(promptPaths.length, 2);
    assert.deepEqual(parsePromptGroupText(listPromptGroups(2, repo, promptPaths)), [[promptPaths[0], promptPaths[1]]]);
});

test("test_two_python_files_without_tests_written_by_the_real_writer_give_two_groups", () => {
    const { repo, promptPaths } = writePromptsOfTwoPythonFiles();
    assert.equal(promptPaths.length, 2);
    assert.deepEqual(parsePromptGroupText(listPromptGroups(2, repo, promptPaths)), [[promptPaths[0]], [promptPaths[1]]]);
});
