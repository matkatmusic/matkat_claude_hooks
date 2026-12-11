import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildJournal, createFirstAddition } from "./journalAdditionTestHelpers.ts";
import type { Journal } from "./journalEntry.ts";
import { renderJournal } from "./renderJournal.ts";
import { updateJournalFiles } from "./updateJournal.ts";
import { createJournalFiles } from "./updateJournalTestHelpers.ts";

test("an update writes the data file and the diagram", () => {
    const files = createJournalFiles(createFirstAddition());
    updateJournalFiles(files.projectRoot, files.inputFile);
    const journal: Journal = JSON.parse(readFileSync(files.journalFile, "utf8"));
    assert.deepEqual(journal, buildJournal([createFirstAddition()]));
    assert.equal(readFileSync(files.diagramFile, "utf8"), renderJournal(journal));
});

test("an update with bad input writes no file", () => {
    const files = createJournalFiles({ date: "bad" });
    const update = updateJournalFiles.bind(null, files.projectRoot, files.inputFile);
    assert.throws(update, /date/);
    assert.equal(existsSync(join(files.projectRoot, ".claude_hooks")), false);
});

test("the command line run writes the diagram", () => {
    const files = createJournalFiles(createFirstAddition());
    const script = join(import.meta.dirname, "updateJournal.ts");
    const run = spawnSync("bun", [script, files.projectRoot, files.inputFile], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.ok(existsSync(files.diagramFile));
});
