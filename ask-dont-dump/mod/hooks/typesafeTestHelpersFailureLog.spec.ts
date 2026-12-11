// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from "bun:test";
import { containsFailureLog, readFailureLog } from "./typesafeTestHelpers";

// function assertReadFailureLogReturnsTextOfLogWrite() {
//     // Make two writes: one other file and one failure log.
//     const fileWrites = [{ path: "/work/other.json", text: "other" }, { path: "/work/p/ask-dont-dump.log", text: "failure" }];
//     // Check that the failure log text comes back.
//     expect(readFailureLog(fileWrites)).toBe("failure");
// }
// test("test_readFailureLog_returns_text_of_log_write", assertReadFailureLogReturnsTextOfLogWrite);

// function assertReadFailureLogReturnsFirstOfTwoLogWrites() {
//     // Make two failure log writes.
//     const fileWrites = [{ path: "/a/ask-dont-dump.log", text: "first" }, { path: "/b/ask-dont-dump.log", text: "second" }];
//     // Check that the first one comes back.
//     expect(readFailureLog(fileWrites)).toBe("first");
// }
// test("test_readFailureLog_returns_first_of_two_log_writes", assertReadFailureLogReturnsFirstOfTwoLogWrites);

// function assertReadFailureLogThrowsWhenNoLogWasWritten() {
//     // Make writes with no failure log.
//     const fileWrites = [{ path: "/work/other.json", text: "other" }];
//     function readWritesWithoutFailureLog() {
//         readFailureLog(fileWrites);
//     }
//     // Check that reading throws.
//     expect(readWritesWithoutFailureLog).toThrow();
// }
// test("test_readFailureLog_throws_when_no_log_was_written", assertReadFailureLogThrowsWhenNoLogWasWritten);

// function assertReadFailureLogThrowsForEmptyWrites() {
//     function readEmptyWrites() {
//         readFailureLog([]);
//     }
//     // Check that reading an empty list throws.
//     expect(readEmptyWrites).toThrow();
// }
// test("test_readFailureLog_throws_for_empty_writes", assertReadFailureLogThrowsForEmptyWrites);

// function assertHasFailureLogIsTrueWhenLogWasWritten() {
//     // Make a write of the failure log.
//     const fileWrites = [{ path: "/work/p/ask-dont-dump.log", text: "failure" }];
//     // Check that the answer is true.
//     expect(containsFailureLog(fileWrites)).toBe(true);
// }
// test("test_hasFailureLog_is_true_when_log_was_written", assertHasFailureLogIsTrueWhenLogWasWritten);

// function assertHasFailureLogIsFalseWhenOnlyOtherFilesWereWritten() {
//     // Make a write of a file whose name only ends close to the log name.
//     const fileWrites = [{ path: "/work/p/not-ask-dont-dump.log.bak", text: "x" }];
//     // Check that the answer is false.
//     expect(containsFailureLog(fileWrites)).toBe(false);
// }
// test("test_hasFailureLog_is_false_when_only_other_files_were_written", assertHasFailureLogIsFalseWhenOnlyOtherFilesWereWritten);

// function assertHasFailureLogIsFalseForEmptyWrites() {
//     // Check that an empty list gives false.
//     expect(containsFailureLog([])).toBe(false);
// }
// test("test_hasFailureLog_is_false_for_empty_writes", assertHasFailureLogIsFalseForEmptyWrites);
