import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listSubmoduleTests } from "./submoduleTests.ts";
import { createRepoWithChangedSubmodule, formatPackageText } from "./submoduleTestsTestHelpers.ts";
import { removeEarlierTmuxFolders } from "./tmuxFolders.ts";

test("test_the_npm_default_test_script_is_no_test_command", () => {
    const repo = createRepoWithChangedSubmodule(formatPackageText('echo "Error: no test specified" && exit 1'));
    assert.deepEqual(listSubmoduleTests(repo), { testStepLines: [], submodulesWithoutTestCommand: ["lib"] });
});

test("test_an_empty_test_script_is_no_test_command", () => {
    const repo = createRepoWithChangedSubmodule(formatPackageText(""));
    assert.deepEqual(listSubmoduleTests(repo), { testStepLines: [], submodulesWithoutTestCommand: ["lib"] });
});

test("test_scripts_with_no_test_key_is_no_test_command", () => {
    const repo = createRepoWithChangedSubmodule(JSON.stringify({ scripts: { build: "true" } }));
    assert.deepEqual(listSubmoduleTests(repo), { testStepLines: [], submodulesWithoutTestCommand: ["lib"] });
});

test("test_a_package_file_with_no_scripts_is_no_test_command", () => {
    const repo = createRepoWithChangedSubmodule(JSON.stringify({ name: "lib" }));
    assert.deepEqual(listSubmoduleTests(repo), { testStepLines: [], submodulesWithoutTestCommand: ["lib"] });
});

test("test_a_real_script_with_the_word_test_is_a_test_command", () => {
    const repo = createRepoWithChangedSubmodule(formatPackageText("bun test"));
    assert.deepEqual(listSubmoduleTests(repo).submodulesWithoutTestCommand, []);
    removeEarlierTmuxFolders(repo);
});
