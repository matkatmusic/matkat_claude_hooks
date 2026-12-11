// No test, because the function calls code the script could not trace: - setUpCheckerStubs
// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from "bun:test";
import type { Engine } from "claude-code/testing";
import { executeTurnAndWait, getAnswer, getNudgePath, readNudgeFile } from "./checkerTestHelpers";

// function buildNudgeText(did: string): string {
//     return JSON.stringify([{ did, do: "do it", proof: "proof" }]);
// }

// function createFakeEngine(completeCalls: unknown[]): Engine {
//     async function storeCompleteCall(input: unknown) {
//         completeCalls.push(input);
//     }
//     return { turn: { complete: storeCompleteCall } } as unknown as Engine;
// }

// function assertReadNudgeFileReturnsParsedArrayFromNudgePath() {
//     // Write one nudge file text at the nudge path.
//     const fileWrites = [{ path: getNudgePath(), text: buildNudgeText("first") }];
//     // Read the nudge file.
//     const nudges = readNudgeFile(fileWrites);
//     // Check that the parsed array comes back.
//     expect(nudges).toEqual([{ did: "first", do: "do it", proof: "proof" }]);
// }
// test("test_readNudgeFile_returns_parsed_array_from_nudge_path", assertReadNudgeFileReturnsParsedArrayFromNudgePath);

// function assertReadNudgeFileUsesLastWriteToNudgePath() {
//     // Write two nudge file texts at the nudge path.
//     const fileWrites = [{ path: getNudgePath(), text: buildNudgeText("first") }, { path: getNudgePath(), text: buildNudgeText("second") }];
//     // Read the nudge file.
//     const nudges = readNudgeFile(fileWrites);
//     // Check that the second write wins.
//     expect(nudges[0]?.did).toBe("second");
// }
// test("test_readNudgeFile_uses_last_write_to_nudge_path", assertReadNudgeFileUsesLastWriteToNudgePath);

// function assertReadNudgeFileIgnoresWritesToOtherPaths() {
//     // Write a nudge text at the nudge path, then a different text at another path.
//     const fileWrites = [{ path: getNudgePath(), text: buildNudgeText("first") }, { path: "/work/p/other.json", text: buildNudgeText("other") }];
//     // Read the nudge file.
//     const nudges = readNudgeFile(fileWrites);
//     // Check that the other path does not replace the nudge text.
//     expect(nudges[0]?.did).toBe("first");
// }
// test("test_readNudgeFile_ignores_writes_to_other_paths", assertReadNudgeFileIgnoresWritesToOtherPaths);

// function assertReadNudgeFileThrowsWhenNothingWasWritten() {
//     // Start with no file writes.
//     const fileWrites: { path: string; text: string }[] = [];
//     function readNudgeFileWithNoWrites() {
//         readNudgeFile(fileWrites);
//     }
//     // Check that reading the nudge file throws.
//     expect(readNudgeFileWithNoWrites).toThrow("the nudge file was not written");
// }
// test("test_readNudgeFile_throws_when_nothing_was_written", assertReadNudgeFileThrowsWhenNothingWasWritten);

// function assertReadNudgeFileThrowsWhenOnlyOtherPathsWereWritten() {
//     // Write a text only at another path.
//     const fileWrites = [{ path: "/work/p/other.json", text: buildNudgeText("other") }];
//     function readNudgeFileWithOtherWrites() {
//         readNudgeFile(fileWrites);
//     }
//     // Check that reading the nudge file throws.
//     expect(readNudgeFileWithOtherWrites).toThrow("the nudge file was not written");
// }
// test("test_readNudgeFile_throws_when_only_other_paths_were_written", assertReadNudgeFileThrowsWhenOnlyOtherPathsWereWritten);

// function assertReadNudgeFileReturnsEmptyArrayForEmptyJsonArray() {
//     // Write an empty JSON array at the nudge path.
//     const fileWrites = [{ path: getNudgePath(), text: "[]" }];
//     // Check that the result is an empty array.
//     expect(readNudgeFile(fileWrites)).toEqual([]);
// }
// test("test_readNudgeFile_returns_empty_array_for_empty_json_array", assertReadNudgeFileReturnsEmptyArrayForEmptyJsonArray);

// async function assertExecuteTurnAndWaitCompletesTurnWithDefaultAnswer() {
//     // Create a fake engine that records turn.complete calls.
//     const completeCalls: unknown[] = [];
//     const fakeEngine = createFakeEngine(completeCalls);
//     // Run the turn with no answer.
//     await executeTurnAndWait(fakeEngine);
//     // Check that one call carried the default answer.
//     expect(completeCalls).toEqual([getAnswer()]);
// }
// test("test_executeTurnAndWait_completes_turn_with_default_answer", assertExecuteTurnAndWaitCompletesTurnWithDefaultAnswer);

// async function assertExecuteTurnAndWaitCompletesTurnWithGivenAnswer() {
//     // Create a fake engine that records turn.complete calls.
//     const completeCalls: unknown[] = [];
//     const fakeEngine = createFakeEngine(completeCalls);
//     // Run the turn with a custom answer.
//     await executeTurnAndWait(fakeEngine, "custom reply");
//     // Check that the call carried the custom answer and the other default fields.
//     expect(completeCalls).toEqual([{ ...getAnswer(), answer: "custom reply" }]);
// }
// test("test_executeTurnAndWait_completes_turn_with_given_answer", assertExecuteTurnAndWaitCompletesTurnWithGivenAnswer);

// async function assertExecuteTurnAndWaitCompletesTurnWithEmptyAnswer() {
//     // Create a fake engine that records turn.complete calls.
//     const completeCalls: unknown[] = [];
//     const fakeEngine = createFakeEngine(completeCalls);
//     // Run the turn with an empty answer.
//     await executeTurnAndWait(fakeEngine, "");
//     // Check that the empty answer is kept and not replaced by the default.
//     expect(completeCalls).toEqual([{ ...getAnswer(), answer: "" }]);
// }
// test("test_executeTurnAndWait_completes_turn_with_empty_answer", assertExecuteTurnAndWaitCompletesTurnWithEmptyAnswer);

// async function assertExecuteTurnAndWaitLetsEarlierTimerFire() {
//     // Queue a timer before the turn runs.
//     const timerState = { isFired: false };
//     function markTimerFired() {
//         timerState.isFired = true;
//     }
//     setTimeout(markTimerFired, 0);
//     // Run the turn.
//     await executeTurnAndWait(createFakeEngine([]));
//     // Check that the earlier timer already fired when the function returned.
//     expect(timerState.isFired).toBe(true);
// }
// test("test_executeTurnAndWait_lets_earlier_timer_fire", assertExecuteTurnAndWaitLetsEarlierTimerFire);
