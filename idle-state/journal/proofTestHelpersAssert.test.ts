import { test } from "node:test";
import { strict as assert } from "node:assert";
import { assertProofFails, assertProofPasses, createCommit, createRepo } from "./proofTestHelpers.ts";

// function test_assertProofPassesAcceptsAGoodCommitHash(): void {
//     // make a repository with a commit
//     const repo = createRepo();
//     const hash = createCommit(repo, "work");
//     // the function does not throw for that hash
//     assert.doesNotThrow(assertProofPasses.bind(null, hash, repo));
// }

// function test_assertProofPassesAcceptsNoneForTheKindDistraction(): void {
//     // make a repository
//     const repo = createRepo();
//     // the function does not throw for none with the kind distraction
//     assert.doesNotThrow(assertProofPasses.bind(null, "none", repo, "distraction"));
// }

// function test_assertProofPassesThrowsForAMissingCommitHash(): void {
//     // make a repository
//     const repo = createRepo();
//     // the function throws for a hash that no commit has
//     assert.throws(assertProofPasses.bind(null, "abcdef1", repo));
// }

// function test_assertProofPassesThrowsForNoneWithTheDefaultKind(): void {
//     // make a repository
//     const repo = createRepo();
//     // the function throws, because none is not allowed for the kind finished
//     assert.throws(assertProofPasses.bind(null, "none", repo));
// }

// function test_assertProofFailsAcceptsAMissingCommitHash(): void {
//     // make a repository
//     const repo = createRepo();
//     // the function does not throw for a hash that no commit has
//     assert.doesNotThrow(assertProofFails.bind(null, "abcdef1", repo, /./));
// }

// function test_assertProofFailsAcceptsNoneWithTheDefaultKind(): void {
//     // make a repository
//     const repo = createRepo();
//     // the function does not throw, because none is not allowed for the kind finished
//     assert.doesNotThrow(assertProofFails.bind(null, "none", repo, /./));
// }

// function test_assertProofFailsThrowsForAGoodCommitHash(): void {
//     // make a repository with a commit
//     const repo = createRepo();
//     const hash = createCommit(repo, "work");
//     // the function throws, because the check passes for that hash
//     assert.throws(assertProofFails.bind(null, hash, repo, /./));
// }

// function test_assertProofFailsThrowsForNoneWithTheKindDistraction(): void {
//     // make a repository
//     const repo = createRepo();
//     // the function throws, because none is allowed for the kind distraction
//     assert.throws(assertProofFails.bind(null, "none", repo, /./, "distraction"));
// }

// function test_assertProofFailsThrowsWhenTheReasonDoesNotMatchTheOutput(): void {
//     // make a repository
//     const repo = createRepo();
//     // the function throws when the pattern matches nothing in the output
//     assert.throws(assertProofFails.bind(null, "abcdef1", repo, /^no output has this text$/));
// }

// test("assertProofPasses accepts a good commit hash", test_assertProofPassesAcceptsAGoodCommitHash);
// test("assertProofPasses accepts none for the kind distraction", test_assertProofPassesAcceptsNoneForTheKindDistraction);
// test("assertProofPasses throws for a missing commit hash", test_assertProofPassesThrowsForAMissingCommitHash);
// test("assertProofPasses throws for none with the default kind", test_assertProofPassesThrowsForNoneWithTheDefaultKind);
// test("assertProofFails accepts a missing commit hash", test_assertProofFailsAcceptsAMissingCommitHash);
// test("assertProofFails accepts none with the default kind", test_assertProofFailsAcceptsNoneWithTheDefaultKind);
// test("assertProofFails throws for a good commit hash", test_assertProofFailsThrowsForAGoodCommitHash);
// test("assertProofFails throws for none with the kind distraction", test_assertProofFailsThrowsForNoneWithTheKindDistraction);
// test("assertProofFails throws when the reason does not match the output", test_assertProofFailsThrowsWhenTheReasonDoesNotMatchTheOutput);
