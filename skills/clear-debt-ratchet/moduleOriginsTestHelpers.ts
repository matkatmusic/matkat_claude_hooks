// test-helpers
import { strict as assert } from "node:assert";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { type BlockReason, listSourceFacts, loadSourceProgram, type SourceFacts } from "./sourceFacts.ts";

// Writes a.ts and the other files into a new folder, and traces a.ts.
function getSourceFactsOfTracedSource(source: string, otherFiles: Record<string, string> = {}): SourceFacts {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/source facts-`));
    for (const [name, text] of Object.entries({ ...otherFiles, "a.ts": source }))
        writeFileSync(`${folder}/${name}`, text);
    return listSourceFacts(loadSourceProgram([`${folder}/a.ts`]), `${folder}/a.ts`);
}

export function assertLocalLoadIsNotTakenAsAPackage(load: string, reason: BlockReason): void {
    const otherFiles = { "b.ts": `import { spawnSync } from "node:child_process";\nexport function openPane() { spawnSync("tmux"); }\n` };
    const facts = getSourceFactsOfTracedSource(`export async function run() { ${load} lib.openPane(); }\n`, otherFiles);
    assert.deepEqual(facts.untestable, [{ functionName: "run", reason }]);
}
