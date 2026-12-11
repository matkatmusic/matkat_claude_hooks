import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHandoffWithOneBadEntry, readHandoff, setProof } from "./checkJournalProofsTestHelpers.ts";
import { createFolder, createHandoff, createRepo, executeCheck } from "./proofTestHelpers.ts";

test("test_first_bad_run_counts_one_round", () => {
    const handoffPath = createHandoffWithOneBadEntry();
    const result = executeCheck(handoffPath, createRepo());
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /journal entry 2 is not good/);
    const state = readHandoff(handoffPath);
    assert.equal(state.proofCorrectionRounds, 1);
    assert.equal(state.journal[1].notVerified, undefined);
});

test("test_second_run_after_a_correction_passes", () => {
    const handoffPath = createHandoffWithOneBadEntry();
    const repo = createRepo();
    executeCheck(handoffPath, repo);
    setProof(handoffPath, 1, "b.ts");
    const result = executeCheck(handoffPath, repo);
    assert.equal(result.status, 0, result.stdout + result.stderr);
});

test("test_third_bad_run_marks_the_bad_entry", () => {
    const handoffPath = createHandoffWithOneBadEntry();
    const repo = createRepo();
    assert.equal(executeCheck(handoffPath, repo).status, 1);
    assert.equal(executeCheck(handoffPath, repo).status, 1);
    const result = executeCheck(handoffPath, repo);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const state = readHandoff(handoffPath);
    assert.match(state.journal[1].notVerified, /not allowed for the kind finished/);
    assert.equal(state.journal[0].notVerified, undefined);
});

test("test_final_run_marks_at_once", () => {
    const handoffPath = createHandoffWithOneBadEntry();
    const result = executeCheck(handoffPath, createRepo(), ["--final"]);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(readHandoff(handoffPath).journal[1].notVerified, /not allowed/);
});

test("test_corrected_entry_loses_its_mark", () => {
    const handoffPath = createHandoffWithOneBadEntry();
    const repo = createRepo();
    executeCheck(handoffPath, repo, ["--final"]);
    setProof(handoffPath, 1, "b.ts");
    executeCheck(handoffPath, repo);
    assert.equal(readHandoff(handoffPath).journal[1].notVerified, undefined);
});

test("test_empty_journal_passes", () => {
    const result = executeCheck(createHandoff([]), createRepo());
    assert.equal(result.status, 0, result.stdout + result.stderr);
});

test("test_missing_journal_key_in_the_handoff_fails_the_proof_check", () => {
    const handoffPath = join(createFolder(), "handoff.json");
    writeFileSync(handoffPath, JSON.stringify({ sessionId: "abc" }));
    const result = executeCheck(handoffPath, createRepo());
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /no journal key/);
});
