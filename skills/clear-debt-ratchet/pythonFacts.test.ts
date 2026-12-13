import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readPythonFacts } from "./pythonFacts.ts";

test("test_readPythonFacts_leaves_out_a_file_that_does_not_parse", () => {
    // a good file and a file with def getBroken(
    const folder = mkdtempSync(join(tmpdir(), "pythonFacts-"));
    const goodPath = join(folder, "good.py");
    const brokenPath = join(folder, "broken.py");
    writeFileSync(goodPath, "def getA():\n    pass\n");
    writeFileSync(brokenPath, "def getBroken(\n");
    // assert facts for the good file only
    // assert.deepEqual(readPythonFacts([goodPath, brokenPath]), { [goodPath]: { functionNames: ["getA"], hasImportWork: false, importedFiles: [] } });
    assert.deepEqual(readPythonFacts([goodPath, brokenPath]), { [goodPath]: { functionNames: ["getA"], hasImportWork: false, importedFiles: [], exportedValues: [] } });
});

test("test_readPythonFacts_does_not_run_the_file", () => {
    // write a .py file that creates a marker file at the top level
    const folder = mkdtempSync(join(tmpdir(), "pythonFacts-"));
    const sourcePath = join(folder, "writeMarker.py");
    const markerPath = join(folder, "marker.txt");
    writeFileSync(sourcePath, `open(${JSON.stringify(markerPath)}, "w").close()\n`);
    // read its facts, assert hasImportWork is true
    assert.equal(readPythonFacts([sourcePath])[sourcePath]?.hasImportWork, true);
    // assert the marker file does not exist
    assert.equal(existsSync(markerPath), false);
});
