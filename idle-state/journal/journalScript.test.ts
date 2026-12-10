import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildLogText, createEntry, createFolder, createRepo, createState, createTwoDateLog, createWorktree, getSessionId } from "./journalTestHelpers.ts";
import type { HandoffState } from "./journalTypes.ts";

function executeScript(projectRoot: string, state: HandoffState) {
    const folder = createFolder();
    const handoffPath = join(folder, "handoff.json");
    const chatLogPath = join(folder, "chat.jsonl");
    writeFileSync(handoffPath, JSON.stringify(state));
    writeFileSync(chatLogPath, buildLogText(createTwoDateLog()));
    const scriptPath = join(import.meta.dirname, "addJournalFromState.ts");
    // bun test sets its own time zone: the script must read the clock in that zone too
    const env = { ...process.env, TZ: Intl.DateTimeFormat().resolvedOptions().timeZone };
    // the current folder is not the project, so journal paths must come from the project root
    return spawnSync(process.execPath, [scriptPath, handoffPath, chatLogPath, projectRoot], { cwd: folder, env, encoding: "utf8" });
}

function readJournalDiagrams(projectRoot: string): string {
    const journalFolder = join(projectRoot, ".claude_hooks", "journal");
    const names = readdirSync(journalFolder, { recursive: true, encoding: "utf8" });
    let diagrams = "";
    for (const name of names) {
        const isDiagram = name.endsWith(".mmd");
        if (isDiagram)
            diagrams += readFileSync(join(journalFolder, name), "utf8");
    }
    return diagrams;
}

function assertScriptAddsTheEntriesOfEachDate(): void {
    // a chat that crossed midnight, run from another folder
    const repo = createRepo();
    const result = executeScript(repo, createState(["late work", "early work"]));
    assert.equal(result.status, 0, result.stderr);
    // both entry times are in the journal diagrams of the project
    const diagrams = readJournalDiagrams(repo);
    assert.match(diagrams, /23:50 Did a thing\./);
    assert.match(diagrams, /00:20 Did a thing\./);
}

function assertScriptInAWorktreeWritesTheMainJournal(): void {
    const repo = createRepo();
    const worktree = createWorktree(repo);
    const result = executeScript(worktree, createState(["late work"]));
    assert.equal(result.status, 0, result.stderr);
    assert.match(readJournalDiagrams(repo), /23:50 Did a thing\./);
    assert.equal(existsSync(join(worktree, ".claude_hooks")), false);
}

function assertScriptWithAnEmptyJournalWritesNothing(): void {
    const repo = createRepo();
    const result = executeScript(repo, createState([]));
    assert.equal(result.status, 0, result.stderr);
    assert.equal(existsSync(join(repo, ".claude_hooks")), false);
}

function assertScriptFailsWhenTheJournalUpdateFails(): void {
    // the journal script rejects an unknown kind
    const state: HandoffState = { sessionId: getSessionId(), journal: [{ ...createEntry("late work"), kind: "unknown" }] };
    const result = executeScript(createRepo(), state);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /kind/);
}

function assertScriptOutsideARepositoryWritesTheJournalInTheFolder(): void {
    // the project is a folder with no git data
    const folder = createFolder();
    const result = executeScript(folder, createState(["late work"]));
    assert.equal(result.status, 0, result.stderr);
    // the journal is in the folder itself
    assert.match(readJournalDiagrams(folder), /23:50 Did a thing\./);
}

test("test_script_adds_the_entries_of_each_date_to_the_journal", assertScriptAddsTheEntriesOfEachDate);
test("test_script_in_a_worktree_writes_the_journal_of_the_main_folder", assertScriptInAWorktreeWritesTheMainJournal);
test("test_script_with_an_empty_journal_writes_nothing", assertScriptWithAnEmptyJournalWritesNothing);
test("test_script_fails_when_the_journal_update_fails", assertScriptFailsWhenTheJournalUpdateFails);
test("test_script_outside_a_repository_writes_the_journal_in_the_folder", assertScriptOutsideARepositoryWritesTheJournalInTheFolder);
