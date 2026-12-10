import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createEntry, createFolder, createHandoff, createRepo, executeCheck } from "./proofTestHelpers.ts";

function assertEmptyJournalPasses(): void {
    const result = executeCheck(createHandoff([]), createRepo());
    assert.equal(result.status, 0, result.stdout + result.stderr);
}

function assertMissingJournalKeyThrows(): void {
    const handoffPath = join(createFolder(), "handoff.json");
    writeFileSync(handoffPath, JSON.stringify({ sessionId: "abc" }));
    const result = executeCheck(handoffPath, createRepo());
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /no journal key/);
}

function readHandoff(handoffPath: string) {
    return JSON.parse(readFileSync(handoffPath, "utf8"));
}

function setProof(handoffPath: string, entryIndex: number, proof: string): void {
    const state = readHandoff(handoffPath);
    state.journal[entryIndex].proof = proof;
    writeFileSync(handoffPath, JSON.stringify(state));
}

// entry 1 is good (a file name), entry 2 is bad ("none" for finished work)
function createHandoffWithOneBadEntry(): string {
    return createHandoff([createEntry("a.ts"), createEntry("none")]);
}

function assertFirstBadRunCountsOneRound(): void {
    const handoffPath = createHandoffWithOneBadEntry();
    const result = executeCheck(handoffPath, createRepo());
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /journal entry 2 is not good/);
    const state = readHandoff(handoffPath);
    assert.equal(state.proofCorrectionRounds, 1);
    assert.equal(state.journal[1].notVerified, undefined);
}

function assertSecondRunAfterACorrectionPasses(): void {
    const handoffPath = createHandoffWithOneBadEntry();
    const repo = createRepo();
    executeCheck(handoffPath, repo);
    setProof(handoffPath, 1, "b.ts");
    const result = executeCheck(handoffPath, repo);
    assert.equal(result.status, 0, result.stdout + result.stderr);
}

function assertThirdBadRunMarksTheBadEntry(): void {
    const handoffPath = createHandoffWithOneBadEntry();
    const repo = createRepo();
    assert.equal(executeCheck(handoffPath, repo).status, 1);
    assert.equal(executeCheck(handoffPath, repo).status, 1);
    const result = executeCheck(handoffPath, repo);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const state = readHandoff(handoffPath);
    assert.match(state.journal[1].notVerified, /not allowed for the kind finished/);
    assert.equal(state.journal[0].notVerified, undefined);
}

function assertFinalRunMarksAtOnce(): void {
    const handoffPath = createHandoffWithOneBadEntry();
    const result = executeCheck(handoffPath, createRepo(), ["--final"]);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(readHandoff(handoffPath).journal[1].notVerified, /not allowed/);
}

function assertCorrectedEntryLosesItsMark(): void {
    const handoffPath = createHandoffWithOneBadEntry();
    const repo = createRepo();
    executeCheck(handoffPath, repo, ["--final"]);
    setProof(handoffPath, 1, "b.ts");
    executeCheck(handoffPath, repo);
    assert.equal(readHandoff(handoffPath).journal[1].notVerified, undefined);
}

test("test_first_bad_run_counts_one_round", assertFirstBadRunCountsOneRound);
test("test_second_run_after_a_correction_passes", assertSecondRunAfterACorrectionPasses);
test("test_third_bad_run_marks_the_bad_entry", assertThirdBadRunMarksTheBadEntry);
test("test_final_run_marks_at_once", assertFinalRunMarksAtOnce);
test("test_corrected_entry_loses_its_mark", assertCorrectedEntryLosesItsMark);
test("test_empty_journal_passes", assertEmptyJournalPasses);
test("test_missing_journal_key_throws", assertMissingJournalKeyThrows);
