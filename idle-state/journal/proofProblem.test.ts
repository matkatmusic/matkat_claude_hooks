import { test } from "node:test";
import { strict as assert } from "node:assert";
import { assertProofFails, assertProofPasses, createHandoff, createRepo, executeCheck } from "./proofTestHelpers.ts";

test("test_proof_that_is_a_number_fails", () => {
    const handoffPath = createHandoff([{ promptStart: "do it", sentence: "Did a thing.", kind: "work", proof: 172 as unknown as string }]);
    const result = executeCheck(handoffPath, createRepo());
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /no "proof" key with text/);
});

test("test_entry_without_a_proof_key_fails", () => {
    const handoffPath = createHandoff([{ promptStart: "do it", sentence: "Did a thing.", kind: "work" }]);
    const result = executeCheck(handoffPath, createRepo());
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /no "proof" key/);
});

test("test_none_fails_for_work", () => {
    assertProofFails("none", createRepo(), /not allowed for the kind work/, "work");
});

test("test_none_fails_for_finished", () => {
    assertProofFails("none", createRepo(), /not allowed for the kind finished/, "finished");
});

test("test_none_passes_for_distraction", () => {
    assertProofPasses("none", createRepo(), "distraction");
});

test("test_none_passes_for_blocked", () => {
    assertProofPasses("none", createRepo(), "blocked");
});

test("test_none_passes_for_dropped", () => {
    assertProofPasses("none", createRepo(), "dropped");
});

test("test_none_is_read_without_case", () => {
    assertProofFails("None", createRepo(), /not allowed for the kind work/, "work");
});

test("test_empty_proof_fails", () => {
    assertProofFails("", createRepo(), /the proof is empty/);
});

test("test_file_proof_is_not_checked", () => {
    assertProofPasses("no-such-file.ts", createRepo());
});
