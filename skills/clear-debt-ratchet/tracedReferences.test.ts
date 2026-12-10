// A function that is used as a value counts as a call of it.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { BlockReason, listSourceFacts, loadSourceProgram } from "./sourceFacts.ts";

function assertNamedCallbackThatStartsTmuxBlocksTheExport(): void {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/source facts-`));
    const source = `import { spawnSync } from "node:child_process";\nfunction start() { spawnSync("tmux"); }\nexport function run() { [1].forEach(start); }\n`;
    writeFileSync(`${folder}/a.ts`, source);
    const facts = listSourceFacts(loadSourceProgram([`${folder}/a.ts`]), `${folder}/a.ts`);
    assert.deepEqual(facts.untestable, [{ functionName: "run", reason: BlockReason.Blocked }]);
}

function main(): void {
    test("test_a_named_callback_that_starts_tmux_blocks_the_export", assertNamedCallbackThatStartsTmuxBlocksTheExport);
}

if (import.meta.main) {
    main();
}
