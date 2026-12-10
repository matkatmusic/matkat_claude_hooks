// A local file that is loaded at run time is not a package.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { BlockReason, listSourceFacts, loadSourceProgram, type SourceFacts } from "./sourceFacts.ts";

// Writes a.ts and the other files into a new folder, and traces a.ts.
function getSourceFactsOfTracedSource(source: string, otherFiles: Record<string, string> = {}): SourceFacts {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/source facts-`));
    for (const [name, text] of Object.entries({ ...otherFiles, "a.ts": source }))
        writeFileSync(`${folder}/${name}`, text);
    return listSourceFacts(loadSourceProgram([`${folder}/a.ts`]), `${folder}/a.ts`);
}

function assertLocalLoadIsNotTakenAsAPackage(load: string, reason: BlockReason): void {
    const otherFiles = { "b.ts": `import { spawnSync } from "node:child_process";\nexport function openPane() { spawnSync("tmux"); }\n` };
    const facts = getSourceFactsOfTracedSource(`export async function run() { ${load} lib.openPane(); }\n`, otherFiles);
    assert.deepEqual(facts.untestable, [{ functionName: "run", reason }]);
}

// require() gives no type for a local file, so the tracer says that it cannot follow it.
function assertLocalFileLoadedWithRequireIsNotTakenAsAPackage(): void {
    assertLocalLoadIsNotTakenAsAPackage(`const lib = require("./b.ts");`, BlockReason.Untraced);
}

function assertLocalFileLoadedWithAwaitImportIsNotTakenAsAPackage(): void {
    assertLocalLoadIsNotTakenAsAPackage(`const lib = await import("./b.ts");`, BlockReason.Blocked);
}

test("test_a_local_file_loaded_with_require_is_not_taken_as_a_package", assertLocalFileLoadedWithRequireIsNotTakenAsAPackage);

test("test_a_local_file_loaded_with_await_import_is_not_taken_as_a_package", assertLocalFileLoadedWithAwaitImportIsNotTakenAsAPackage);
