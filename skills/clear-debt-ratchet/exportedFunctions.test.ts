// The source facts list each exported function that the file declares.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { listSourceFacts, loadSourceProgram, type SourceFacts } from "./sourceFacts.ts";

// Writes a.ts and the other files into a new folder, and traces a.ts.
function getTracedSourceFacts(source: string, otherFiles: Record<string, string> = {}): SourceFacts {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/source facts-`));
    for (const [name, text] of Object.entries({ ...otherFiles, "a.ts": source }))
        writeFileSync(`${folder}/${name}`, text);
    return listSourceFacts(loadSourceProgram([`${folder}/a.ts`]), `${folder}/a.ts`);
}

function getSourceWithEachKindOfExport(): string {
    return [
        "export function first() {}",
        "export const second = () => 1;",
        "export default function third() {}",
        "function fourth() {}",
        "export { fourth as renamed };",
        "export class Box { public open() {} private shut() {} static make() {} #hidden() {} }",
        "export const tools = { cut() {}, glue: () => 1, size: 3 };",
        "export interface Shape { side: number }",
        "export const LIMIT = 3;",
        `export { other } from "./b.ts";`,
        `export * from "./b.ts";`,
    ].join("\n");
}

function assertEachKindOfExportIsListed(): void {
    const facts = getTracedSourceFacts(getSourceWithEachKindOfExport(), { "b.ts": "export function other() {}\nexport function more() {}\n" });
    assert.deepEqual([...facts.exportedNames].sort(), ["Box.make", "Box.open", "first", "renamed", "second", "third", "tools.cut", "tools.glue"]);
    assert.deepEqual(facts.untestable, []);
}

function assertAFileWithNoExportListsNothing(): void {
    assert.deepEqual(getTracedSourceFacts("const a = 1;\n").exportedNames, []);
}

function assertAnUnnamedDefaultExportIsListedAsDefault(): void {
    assert.deepEqual(getTracedSourceFacts("export default () => 1;\n").exportedNames, ["default"]);
}

test("test_each_kind_of_export_is_listed", assertEachKindOfExportIsListed);

test("test_a_file_with_no_export_lists_nothing", assertAFileWithNoExportListsNothing);

test("test_an_unnamed_default_export_is_listed_as_default", assertAnUnnamedDefaultExportIsListedAsDefault);
