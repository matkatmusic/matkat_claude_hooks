// The importer map tells which files import a given file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { buildImporterMap } from "./importerMap.ts";
import { createFolder } from "./importerMapTestHelpers.ts";
import { listTestRepairJobs } from "./listTestRepairBatches.ts";

test("test_importer_of_a_relative_ts_import_is_in_the_map", () => {
    // a.ts imports b.ts with a relative path
    const folder = createFolder({ "a.ts": `import { b } from "./b.ts";\n`, "b.ts": "export const b = 1;\n" });
    // build the map from both files
    const importerMap = buildImporterMap([`${folder}/a.ts`, `${folder}/b.ts`]);
    // the set of b.ts holds a.ts
    assert.deepEqual(importerMap.get(`${folder}/b.ts`), new Set([`${folder}/a.ts`]));
});

test("test_js_specifier_maps_to_the_ts_file", () => {
    // a.ts names b.js, and only b.ts is on disk
    const folder = createFolder({ "a.ts": `import { b } from "./b.js";\n`, "b.ts": "export const b = 1;\n" });
    // build the map from the importer
    const importerMap = buildImporterMap([`${folder}/a.ts`]);
    // the only key is b.ts
    assert.deepEqual([...importerMap.keys()], [`${folder}/b.ts`]);
});

test("test_package_import_is_not_in_the_map", () => {
    // a.ts imports a package, and a local file has the same name
    const folder = createFolder({ "a.ts": `import "lodash";\n`, "lodash.ts": "export const b = 1;\n" });
    // build the map from the importer
    const importerMap = buildImporterMap([`${folder}/a.ts`]);
    // the package gives no entry
    assert.equal(importerMap.size, 0);
});

test("test_file_with_no_importer_has_no_entry", () => {
    // a.ts imports b.ts, and nothing imports a.ts
    const folder = createFolder({ "a.ts": `import "./b.ts";\n`, "b.ts": "export const b = 1;\n" });
    // build the map from both files
    const importerMap = buildImporterMap([`${folder}/a.ts`, `${folder}/b.ts`]);
    // a.ts has no entry
    assert.equal(importerMap.has(`${folder}/a.ts`), false);
});

test("test_two_importers_of_one_file_are_both_in_its_set", () => {
    // a.ts imports c.ts, and b.ts exports from c.ts
    const folder = createFolder({ "a.ts": `import "./c";\n`, "b.ts": `export * from "./c.ts";\n`, "c.ts": "export const c = 1;\n" });
    // build the map from both importers
    const importerMap = buildImporterMap([`${folder}/a.ts`, `${folder}/b.ts`]);
    // the set of c.ts holds both
    assert.deepEqual(importerMap.get(`${folder}/c.ts`), new Set([`${folder}/a.ts`, `${folder}/b.ts`]));
});

test("test_buildImporterMap_lists_the_importer_of_a_python_file", () => {
    // make a temp git folder with a source module and a test file that imports it
    const folder = createFolder({ "sourceModule.py": "def getValue():\n    return 1\n", "test_sourceModule.py": "from sourceModule import getValue\n" });
    execFileSync("git", ["init", "--quiet", folder]);
    // build the map of the test file
    const importerMap = buildImporterMap([`${folder}/test_sourceModule.py`]);
    // assert the source path maps to a set that holds the test file
    assert.deepEqual(importerMap.get(`${folder}/sourceModule.py`), new Set([`${folder}/test_sourceModule.py`]));
});

test("test_buildImporterMap_does_not_list_an_init_file_as_its_own_importer", () => {
    // __init__.py imports a module of its own folder with "from . import"
    const folder = createFolder({ "__init__.py": "from . import sourceModule\n", "sourceModule.py": "" });
    execFileSync("git", ["init", "--quiet", folder]);
    const importerMap = buildImporterMap([`${folder}/__init__.py`]);
    // the only key is the imported module
    assert.deepEqual([...importerMap.keys()], [`${folder}/sourceModule.py`]);
});

test("test_listTestRepairJobs_puts_the_python_source_in_the_file_set", () => {
    // same temp folder
    const folder = createFolder({ "sourceModule.py": "def getValue():\n    return 1\n", "test_sourceModule.py": "from sourceModule import getValue\n" });
    execFileSync("git", ["init", "--quiet", folder]);
    // call listTestRepairJobs with one failing test of the test file
    const jobs = listTestRepairJobs([{ file: `${folder}/test_sourceModule.py`, name: "test_getValue_returns_one" }]);
    // assert fileSet is the test file and the source file
    assert.deepEqual(jobs[0]?.fileSet, [`${folder}/test_sourceModule.py`, `${folder}/sourceModule.py`]);
});
