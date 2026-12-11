// The function node of an exported value is found.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { listSourceFacts, loadSourceProgram } from "./sourceFacts.ts";

test("test_an_unnamed_default_export_is_listed_as_default", () => {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/source facts-`));
    writeFileSync(`${folder}/a.ts`, "export default () => 1;\n");
    const tracedSourceFacts = listSourceFacts(loadSourceProgram([`${folder}/a.ts`]), `${folder}/a.ts`);
    assert.deepEqual(tracedSourceFacts.exportedNames, ["default"]);
});
