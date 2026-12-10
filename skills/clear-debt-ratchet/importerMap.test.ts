// The importer map tells which files import a given file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { buildImporterMap } from "./importerMap.ts";

function createFolder(files: Record<string, string>): string {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/importer map-`));
    for (const [name, text] of Object.entries(files))
        writeFileSync(`${folder}/${name}`, text);
    return folder;
}

function assertImporterOfARelativeTsImportIsInTheMap(): void {
    // a.ts imports b.ts with a relative path
    const folder = createFolder({ "a.ts": `import { b } from "./b.ts";\n`, "b.ts": "export const b = 1;\n" });
    // build the map from both files
    const importerMap = buildImporterMap([`${folder}/a.ts`, `${folder}/b.ts`]);
    // the set of b.ts holds a.ts
    assert.deepEqual(importerMap.get(`${folder}/b.ts`), new Set([`${folder}/a.ts`]));
}

function assertJsSpecifierMapsToTheTsFile(): void {
    // a.ts names b.js, and only b.ts is on disk
    const folder = createFolder({ "a.ts": `import { b } from "./b.js";\n`, "b.ts": "export const b = 1;\n" });
    // build the map from the importer
    const importerMap = buildImporterMap([`${folder}/a.ts`]);
    // the only key is b.ts
    assert.deepEqual([...importerMap.keys()], [`${folder}/b.ts`]);
}

function assertPackageImportIsNotInTheMap(): void {
    // a.ts imports a package, and a local file has the same name
    const folder = createFolder({ "a.ts": `import "lodash";\n`, "lodash.ts": "export const b = 1;\n" });
    // build the map from the importer
    const importerMap = buildImporterMap([`${folder}/a.ts`]);
    // the package gives no entry
    assert.equal(importerMap.size, 0);
}

function assertFileWithNoImporterHasNoEntry(): void {
    // a.ts imports b.ts, and nothing imports a.ts
    const folder = createFolder({ "a.ts": `import "./b.ts";\n`, "b.ts": "export const b = 1;\n" });
    // build the map from both files
    const importerMap = buildImporterMap([`${folder}/a.ts`, `${folder}/b.ts`]);
    // a.ts has no entry
    assert.equal(importerMap.has(`${folder}/a.ts`), false);
}

function assertTwoImportersOfOneFileAreBothInItsSet(): void {
    // a.ts imports c.ts, and b.ts exports from c.ts
    const folder = createFolder({ "a.ts": `import "./c";\n`, "b.ts": `export * from "./c.ts";\n`, "c.ts": "export const c = 1;\n" });
    // build the map from both importers
    const importerMap = buildImporterMap([`${folder}/a.ts`, `${folder}/b.ts`]);
    // the set of c.ts holds both
    assert.deepEqual(importerMap.get(`${folder}/c.ts`), new Set([`${folder}/a.ts`, `${folder}/b.ts`]));
}

test("test_importer_of_a_relative_ts_import_is_in_the_map", assertImporterOfARelativeTsImportIsInTheMap);
test("test_js_specifier_maps_to_the_ts_file", assertJsSpecifierMapsToTheTsFile);
test("test_package_import_is_not_in_the_map", assertPackageImportIsNotInTheMap);
test("test_file_with_no_importer_has_no_entry", assertFileWithNoImporterHasNoEntry);
test("test_two_importers_of_one_file_are_both_in_its_set", assertTwoImportersOfOneFileAreBothInItsSet);
