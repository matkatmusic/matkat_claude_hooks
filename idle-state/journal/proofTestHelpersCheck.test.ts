import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { createCommit, createEntry, createFolder, createHandoff, createRepo, executeCheck } from "./proofTestHelpers.ts";

function test_executeCheckExitsWithZeroForAGoodCommitProof(): void {
    // make a repository with a commit and a handoff file that names the commit
    const repo = createRepo();
    const handoffPath = createHandoff([createEntry(createCommit(repo, "work"))]);
    // run the check
    const result = executeCheck(handoffPath, repo);
    // the exit status is 0
    assert.equal(result.status, 0, result.stdout + result.stderr);
}

function test_executeCheckExitsWithOneForAMissingCommitProof(): void {
    // make a repository and a handoff file that names a commit that does not exist
    const repo = createRepo();
    const handoffPath = createHandoff([createEntry("abcdef1")]);
    // run the check
    const result = executeCheck(handoffPath, repo);
    // the exit status is 1
    assert.equal(result.status, 1, result.stdout + result.stderr);
}

function test_executeCheckStoresACorrectionRoundInTheHandoffFileForABadProof(): void {
    // make a repository and a handoff file with a bad proof
    const repo = createRepo();
    const handoffPath = createHandoff([createEntry("abcdef1")]);
    // run the check
    executeCheck(handoffPath, repo);
    // the handoff file holds one correction round
    assert.equal(JSON.parse(readFileSync(handoffPath, "utf8")).proofCorrectionRounds, 1);
}

function test_executeCheckMarksABadEntryWhenTheFinalArgumentIsGiven(): void {
    // make a repository and a handoff file with a bad proof
    const repo = createRepo();
    const handoffPath = createHandoff([createEntry("abcdef1")]);
    // run the check with the final argument
    const result = executeCheck(handoffPath, repo, ["--final"]);
    // the exit status is 0 and the entry has a notVerified text
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(typeof JSON.parse(readFileSync(handoffPath, "utf8")).journal[0].notVerified, "string");
}

// function test_executeCheckAcceptsAGivenConfigFolder(): void {
//     // make a repository, a handoff file with a good proof, and a config folder
//     const repo = createRepo();
//     const handoffPath = createHandoff([createEntry(createCommit(repo, "work"))]);
//     const configFolder = createFolder();
//     // run the check with that config folder
//     const result = executeCheck(handoffPath, repo, [], configFolder);
//     // the exit status is 0
//     assert.equal(result.status, 0, result.stdout + result.stderr);
// }

function test_executeCheckLeavesAGoodEntryWithoutNotVerified(): void {
    // make a repository and a handoff file with a good proof
    const repo = createRepo();
    const handoffPath = createHandoff([createEntry(createCommit(repo, "work"))]);
    // run the check with the final argument
    executeCheck(handoffPath, repo, ["--final"]);
    // the entry has no notVerified key
    assert.equal(JSON.parse(readFileSync(handoffPath, "utf8")).journal[0].notVerified, undefined);
}

test("executeCheck exits with 0 for a good commit proof", test_executeCheckExitsWithZeroForAGoodCommitProof);
test("executeCheck exits with 1 for a missing commit proof", test_executeCheckExitsWithOneForAMissingCommitProof);
test("executeCheck stores a correction round in the handoff file for a bad proof", test_executeCheckStoresACorrectionRoundInTheHandoffFileForABadProof);
test("executeCheck marks a bad entry when the final argument is given", test_executeCheckMarksABadEntryWhenTheFinalArgumentIsGiven);
// test("executeCheck accepts a given config folder", test_executeCheckAcceptsAGivenConfigFolder);
test("executeCheck leaves a good entry without notVerified", test_executeCheckLeavesAGoodEntryWithoutNotVerified);
