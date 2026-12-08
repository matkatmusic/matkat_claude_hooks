// The function node of an exported value is found.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { listSourceFacts, loadSourceProgram, type SourceFacts } from "./sourceFacts.ts";

// Writes a.ts into a new folder, and traces a.ts.
function getTracedSourceFacts(source: string): SourceFacts {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/source facts-`));
    writeFileSync(`${folder}/a.ts`, source);
    return listSourceFacts(loadSourceProgram([`${folder}/a.ts`]), `${folder}/a.ts`);
}

function assertAnUnnamedDefaultExportIsListedAsDefault(): void {
    assert.deepEqual(getTracedSourceFacts("export default () => 1;\n").exportedNames, ["default"]);
}

test("test_an_unnamed_default_export_is_listed_as_default", assertAnUnnamedDefaultExportIsListedAsDefault);
