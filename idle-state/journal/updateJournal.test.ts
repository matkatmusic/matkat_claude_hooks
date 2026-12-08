import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildJournal, createFirstAddition } from "./journalAdditionTestHelpers.ts";
import type { Journal } from "./journalEntry.ts";
import { renderJournal } from "./renderJournal.ts";
import { updateJournalFiles } from "./updateJournal.ts";

// 2030-01-01 is a Tuesday, so its week starts on 2029-12-31.
function createJournalFiles(input: unknown) {
    const projectRoot = mkdtempSync(join(tmpdir(), "journal-"));
    const folder = join(projectRoot, ".claude_hooks", "journal");
    const files = {
        projectRoot,
        journalFile: join(folder, "journal-2029-12-31-1.json"),
        diagramFile: join(folder, "journal-2029-12-31-1.mmd"),
        inputFile: join(projectRoot, "input.json"),
    };
    writeFileSync(files.inputFile, JSON.stringify(input));
    return files;
}

function test_updateWritesDataFileAndDiagram(): void {
    const files = createJournalFiles(createFirstAddition());
    updateJournalFiles(files.projectRoot, files.inputFile);
    const journal: Journal = JSON.parse(readFileSync(files.journalFile, "utf8"));
    assert.deepEqual(journal, buildJournal([createFirstAddition()]));
    assert.equal(readFileSync(files.diagramFile, "utf8"), renderJournal(journal));
}

function test_updateWithBadInputWritesNoFile(): void {
    const files = createJournalFiles({ date: "bad" });
    const update = updateJournalFiles.bind(null, files.projectRoot, files.inputFile);
    assert.throws(update, /date/);
    assert.equal(existsSync(join(files.projectRoot, ".claude_hooks")), false);
}

function test_updateRunsFromCommandLine(): void {
    const files = createJournalFiles(createFirstAddition());
    const script = join(import.meta.dirname, "updateJournal.ts");
    const run = spawnSync("bun", [script, files.projectRoot, files.inputFile], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.ok(existsSync(files.diagramFile));
}

test("an update writes the data file and the diagram", test_updateWritesDataFileAndDiagram);
test("an update with bad input writes no file", test_updateWithBadInputWritesNoFile);
test("the command line run writes the diagram", test_updateRunsFromCommandLine);
