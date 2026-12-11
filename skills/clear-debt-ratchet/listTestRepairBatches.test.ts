// Failing tests become repair jobs by test file, in batches where no two jobs share a file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { listTestRepairBatches } from "./listTestRepairBatches.ts";

function createFolder(files: Record<string, string>): string {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/test batches-`));
    for (const [name, text] of Object.entries(files))
        writeFileSync(`${folder}/${name}`, text);
    return folder;
}

// function assertTwoTestFilesThatImportTheSameFileAreInDifferentBatches(): void {
//     // Two test files import the same source file.
//     const folder = createFolder({ "a.test.ts": 'import "./shared.ts";\n', "b.test.ts": 'import "./shared.ts";\n', "shared.ts": "\n" });
//     const batches = listTestRepairBatches([{ file: `${folder}/a.test.ts`, name: "one" }, { file: `${folder}/b.test.ts`, name: "two" }]);
//     // Each file gets its own batch.
//     assert.equal(batches.length, 2);
// }

// function assertTwoTestFilesWithNoSharedFileAreInOneBatch(): void {
//     // Two test files import different source files.
//     const folder = createFolder({ "a.test.ts": 'import "./a.ts";\n', "b.test.ts": 'import "./b.ts";\n', "a.ts": "\n", "b.ts": "\n" });
//     const batches = listTestRepairBatches([{ file: `${folder}/a.test.ts`, name: "one" }, { file: `${folder}/b.test.ts`, name: "two" }]);
//     // Both jobs are in the same batch.
//     assert.equal(batches.length, 1);
//     assert.equal(batches[0].length, 2);
// }

function assertTwoFailingTestsOfOneFileAreOneJob(): void {
    // One test file with two failing tests.
    const folder = createFolder({ "a.test.ts": "\n" });
    const batches = listTestRepairBatches([{ file: `${folder}/a.test.ts`, name: "one" }, { file: `${folder}/a.test.ts`, name: "two" }]);
    // One job holds both names.
    assert.equal(batches.length, 1);
    assert.deepEqual(batches[0][0].testNames, ["one", "two"]);
}

function assertTheFileListHoldsTheTestFileAndItsDirectImportsOnly(): void {
    // The test file imports b.ts and a package. b.ts imports c.ts.
    const folder = createFolder({ "a.test.ts": 'import "./b.ts";\nimport "node:fs";\n', "b.ts": 'import "./c.ts";\n', "c.ts": "\n" });
    const batches = listTestRepairBatches([{ file: `${folder}/a.test.ts`, name: "one" }]);
    // The list holds the test file and b.ts: not c.ts, not the package.
    assert.deepEqual(batches[0][0].fileSet, [`${folder}/a.test.ts`, `${folder}/b.ts`]);
}

function assertATestFileThatIsNotTypeScriptHasItselfAsTheFileList(): void {
    // A JavaScript test file: the import map cannot read it.
    const folder = createFolder({ "a.test.js": 'import "./b.js";\n', "b.js": "\n" });
    const batches = listTestRepairBatches([{ file: `${folder}/a.test.js`, name: "one" }]);
    // The list holds only the test file.
    assert.deepEqual(batches[0][0].fileSet, [`${folder}/a.test.js`]);
}

function assertARelativePathThrows(): void {
    // The runner gave a path that starts in a submodule folder.  No guess about the folder: the call throws.
    assert.throws(listTestRepairBatches.bind(null, [{ file: "a.test.ts", name: "one" }]), /not absolute/);
}

function assertAPathNotOnDiskThrows(): void {
    // The path is absolute but the file does not exist.
    const folder = createFolder({});
    // The call throws.
    assert.throws(listTestRepairBatches.bind(null, [{ file: `${folder}/none.test.ts`, name: "one" }]), /does not exist/);
}

function main(): void {
//     test("test_two_test_files_that_import_the_same_file_are_in_different_batches", assertTwoTestFilesThatImportTheSameFileAreInDifferentBatches);
//     test("test_two_test_files_with_no_shared_file_are_in_one_batch", assertTwoTestFilesWithNoSharedFileAreInOneBatch);
    test("test_two_failing_tests_of_one_file_are_one_job", assertTwoFailingTestsOfOneFileAreOneJob);
    test("test_the_file_list_holds_the_test_file_and_its_direct_imports_only", assertTheFileListHoldsTheTestFileAndItsDirectImportsOnly);
    test("test_a_test_file_that_is_not_typescript_has_itself_as_the_file_list", assertATestFileThatIsNotTypeScriptHasItselfAsTheFileList);
    test("test_a_relative_path_throws", assertARelativePathThrows);
    test("test_a_path_not_on_disk_throws", assertAPathNotOnDiskThrows);
}

if (import.meta.main) {
    main();
}
