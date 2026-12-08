import { test } from "node:test";
import { strict as assert } from "node:assert";
import { assertProofFails, assertProofPasses, createHandoff, createRepo, executeCheck } from "./proofTestHelpers.ts";

function assertNoneFailsForWork(): void {
    assertProofFails("none", createRepo(), /not allowed for the kind work/, "work");
}

function assertNoneFailsForFinished(): void {
    assertProofFails("none", createRepo(), /not allowed for the kind finished/, "finished");
}

function assertNonePassesForDistraction(): void {
    assertProofPasses("none", createRepo(), "distraction");
}

function assertNonePassesForBlocked(): void {
    assertProofPasses("none", createRepo(), "blocked");
}

function assertNonePassesForDropped(): void {
    assertProofPasses("none", createRepo(), "dropped");
}

function assertNoneIsReadWithoutCase(): void {
    assertProofFails("None", createRepo(), /not allowed for the kind work/, "work");
}

function assertEmptyProofFails(): void {
    assertProofFails("", createRepo(), /the proof is empty/);
}

function assertFileProofIsNotChecked(): void {
    assertProofPasses("no-such-file.ts", createRepo());
}

function assertEntryWithoutAProofKeyFails(): void {
    const handoffPath = createHandoff([{ promptStart: "do it", sentence: "Did a thing.", kind: "work" }]);
    const result = executeCheck(handoffPath, createRepo());
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /no "proof" key/);
}

function assertProofThatIsANumberFails(): void {
    const handoffPath = createHandoff([{ promptStart: "do it", sentence: "Did a thing.", kind: "work", proof: 172 as unknown as string }]);
    const result = executeCheck(handoffPath, createRepo());
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /no "proof" key with text/);
}

test("test_proof_that_is_a_number_fails", assertProofThatIsANumberFails);
test("test_entry_without_a_proof_key_fails", assertEntryWithoutAProofKeyFails);
test("test_none_fails_for_work", assertNoneFailsForWork);
test("test_none_fails_for_finished", assertNoneFailsForFinished);
test("test_none_passes_for_distraction", assertNonePassesForDistraction);
test("test_none_passes_for_blocked", assertNonePassesForBlocked);
test("test_none_passes_for_dropped", assertNonePassesForDropped);
test("test_none_is_read_without_case", assertNoneIsReadWithoutCase);
test("test_empty_proof_fails", assertEmptyProofFails);
test("test_file_proof_is_not_checked", assertFileProofIsNotChecked);
