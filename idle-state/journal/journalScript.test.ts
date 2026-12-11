import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createEntry, createFolder, createRepo, createState, createWorktree, getSessionId } from "./journalTestHelpers.ts";
import { executeScript, readJournalDiagrams } from "./journalScriptTestHelpers.ts";
import type { HandoffState } from "./journalTypes.ts";

test("test_script_adds_the_entries_of_each_date_to_the_journal", () => {
    // a chat that crossed midnight, run from another folder
    const repo = createRepo();
    const result = executeScript(repo, createState(["late work", "early work"]));
    assert.equal(result.status, 0, result.stderr);
    // both entry times are in the journal diagrams of the project
    const diagrams = readJournalDiagrams(repo);
    assert.match(diagrams, /23:50 Did a thing\./);
    assert.match(diagrams, /00:20 Did a thing\./);
});

test("test_script_in_a_worktree_writes_the_journal_of_the_main_folder", () => {
    const repo = createRepo();
    const worktree = createWorktree(repo);
    const result = executeScript(worktree, createState(["late work"]));
    assert.equal(result.status, 0, result.stderr);
    assert.match(readJournalDiagrams(repo), /23:50 Did a thing\./);
    assert.equal(existsSync(join(worktree, ".claude_hooks")), false);
});

test("test_script_with_an_empty_journal_writes_nothing", () => {
    const repo = createRepo();
    const result = executeScript(repo, createState([]));
    assert.equal(result.status, 0, result.stderr);
    assert.equal(existsSync(join(repo, ".claude_hooks")), false);
});

test("test_script_fails_when_the_journal_update_fails", () => {
    // the journal script rejects an unknown kind
    const state: HandoffState = { sessionId: getSessionId(), journal: [{ ...createEntry("late work"), kind: "unknown" }] };
    const result = executeScript(createRepo(), state);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /kind/);
});

test("test_script_outside_a_repository_writes_the_journal_in_the_folder", () => {
    // the project is a folder with no git data
    const folder = createFolder();
    const result = executeScript(folder, createState(["late work"]));
    assert.equal(result.status, 0, result.stderr);
    // the journal is in the folder itself
    assert.match(readJournalDiagrams(folder), /23:50 Did a thing\./);
});
