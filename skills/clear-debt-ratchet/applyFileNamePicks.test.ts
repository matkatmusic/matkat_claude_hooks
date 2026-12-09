// The program that applies the names that agents picked for groups of files with one shared new name.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { readdirSync } from "node:fs";
import { createRepo, getSourceText, readRepoFile } from "./renameDebtTestHelper.ts";

function executePicks(repo: string, picks: { path: string; newStem: string }[]): SpawnSyncReturns<string> {
    return spawnSync("bun", [`${import.meta.dirname}/applyFileNamePicks.ts`, JSON.stringify(picks)], { cwd: repo, encoding: "utf8" });
}

function listFileNames(repo: string): string[] {
    const fileNames: string[] = [];
    for (const name of readdirSync(repo)) {
        const isTypeScriptFile = name.endsWith(".ts");
        if (isTypeScriptFile)
            fileNames.push(name);
    }
    return fileNames.sort();
}

function createClashingRepo(): string {
    const files = { "a_b.ts": getSourceText(), "a_b.test.ts": getSourceText(), "a-b.ts": getSourceText(), "importer.ts": `import "./a_b.ts";\n` };
    return createRepo(files);
}

function assertPickedNamesAreAppliedWithTestFilesAndImports(): void {
    // Scenario: a_b.ts has a test file and an importer. The test file and the import follow the picked name.
    const repo = createClashingRepo();
    const run = executePicks(repo, [{ path: `${repo}/a_b.ts`, newStem: "aBParse" }, { path: `${repo}/a-b.ts`, newStem: "aBPrint" }]);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(listFileNames(repo), ["aBParse.test.ts", "aBParse.ts", "aBPrint.ts", "importer.ts"]);
    assert.equal(readRepoFile(repo, "importer.ts"), `import "./aBParse.ts";\n`);
}
test("test_picked_names_are_applied_with_test_files_and_imports", assertPickedNamesAreAppliedWithTestFilesAndImports);

function assertTakenNameIsRejectedAndNothingChanges(): void {
    const repo = createClashingRepo();
    const run = executePicks(repo, [{ path: `${repo}/a_b.ts`, newStem: "importer" }, { path: `${repo}/a-b.ts`, newStem: "aBPrint" }]);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /already taken/);
    assert.deepEqual(listFileNames(repo), ["a-b.ts", "a_b.test.ts", "a_b.ts", "importer.ts"]);
}
test("test_a_taken_name_is_rejected_and_nothing_changes", assertTakenNameIsRejectedAndNothingChanges);

function assertNameThatBreaksTheNamingRuleIsRejected(): void {
    const repo = createClashingRepo();
    const run = executePicks(repo, [{ path: `${repo}/a_b.ts`, newStem: "a_b2" }]);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /naming rule/);
    assert.deepEqual(listFileNames(repo), ["a-b.ts", "a_b.test.ts", "a_b.ts", "importer.ts"]);
}
test("test_a_name_that_breaks_the_naming_rule_is_rejected", assertNameThatBreaksTheNamingRuleIsRejected);

function assertSamePickForTwoFilesIsRejected(): void {
    const repo = createClashingRepo();
    const run = executePicks(repo, [{ path: `${repo}/a_b.ts`, newStem: "aBParse" }, { path: `${repo}/a-b.ts`, newStem: "aBParse" }]);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /same new name/);
    assert.deepEqual(listFileNames(repo), ["a-b.ts", "a_b.test.ts", "a_b.ts", "importer.ts"]);
}
test("test_the_same_pick_for_two_files_is_rejected", assertSamePickForTwoFilesIsRejected);

function assertPickForAMissingFileIsRejected(): void {
    const repo = createClashingRepo();
    const run = executePicks(repo, [{ path: `${repo}/none.ts`, newStem: "aBParse" }]);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /does not exist/);
}
test("test_a_pick_for_a_missing_file_is_rejected", assertPickForAMissingFileIsRejected);
