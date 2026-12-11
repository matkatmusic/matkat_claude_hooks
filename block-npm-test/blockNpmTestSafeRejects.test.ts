// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isSafeTestCommand } from "./blockNpmTestSafe.ts";

// function test_isSafeTestCommandRejectsNonTestCommand() {
//     // Step: give a command that is not a test runner.
//     const isSafe = isSafeTestCommand("rm -rf build");
//     // Step: the command is not safe.
//     assert.equal(isSafe, false);
// }

// test("isSafeTestCommand: non test command is not safe", test_isSafeTestCommandRejectsNonTestCommand);

// function test_isSafeTestCommandRejectsNpmScriptThatIsNotATest() {
//     // Step: give an npm script that builds, not tests.
//     const isSafe = isSafeTestCommand("npm run build");
//     // Step: the command is not safe.
//     assert.equal(isSafe, false);
// }

// test("isSafeTestCommand: npm run build is not safe", test_isSafeTestCommandRejectsNpmScriptThatIsNotATest);

// function test_isSafeTestCommandRejectsDangerousCommandAfterTest() {
//     // Step: give a test, then a delete, joined with &&.
//     const isSafe = isSafeTestCommand("npm test && rm -rf x");
//     // Step: the second segment is not safe, so the command is not safe.
//     assert.equal(isSafe, false);
// }

// test("isSafeTestCommand: one bad segment makes the command unsafe", test_isSafeTestCommandRejectsDangerousCommandAfterTest);

// function test_isSafeTestCommandRejectsCommandAfterErrorRedirect() {
//     // Step: give a test with 2>&1, then a delete glued with a semicolon.
//     const isSafe = isSafeTestCommand("npm test 2>&1;rm f");
//     // Step: the semicolon still splits the segments, so the command is not safe.
//     assert.equal(isSafe, false);
// }

// test("isSafeTestCommand: command after 2>&1 and semicolon is not safe", test_isSafeTestCommandRejectsCommandAfterErrorRedirect);

// function test_isSafeTestCommandRejectsPipe() {
//     // Step: give a test command piped to another command.
//     const isSafe = isSafeTestCommand("npm test | tail -5");
//     // Step: the pipe is a shell operator, so the command is not safe.
//     assert.equal(isSafe, false);
// }

// test("isSafeTestCommand: pipe is not safe", test_isSafeTestCommandRejectsPipe);

// function test_isSafeTestCommandRejectsFileRedirect() {
//     // Step: give a test command that writes to a file.
//     const isSafe = isSafeTestCommand("npm test > out.log");
//     // Step: the redirect is a shell operator, so the command is not safe.
//     assert.equal(isSafe, false);
// }

// test("isSafeTestCommand: file redirect is not safe", test_isSafeTestCommandRejectsFileRedirect);

// function test_isSafeTestCommandRejectsCommandSubstitution() {
//     // Step: give a test command with a command inside $( ).
//     const isSafe = isSafeTestCommand("npm test $(rm x)");
//     // Step: the parentheses are shell operators, so the command is not safe.
//     assert.equal(isSafe, false);
// }

// test("isSafeTestCommand: command substitution is not safe", test_isSafeTestCommandRejectsCommandSubstitution);

// function test_isSafeTestCommandRejectsBackslash() {
//     // Step: give a test command that has a backslash.
//     const isSafe = isSafeTestCommand("npm te\\st");
//     // Step: the backslash is a shell operator, so the command is not safe.
//     assert.equal(isSafe, false);
// }

// test("isSafeTestCommand: backslash is not safe", test_isSafeTestCommandRejectsBackslash);

// function test_isSafeTestCommandRejectsBackgroundOperator() {
//     // Step: give a test command that ends with a single &.
//     const isSafe = isSafeTestCommand("npm test &");
//     // Step: the single & is a shell operator, so the command is not safe.
//     assert.equal(isSafe, false);
// }

// test("isSafeTestCommand: single ampersand is not safe", test_isSafeTestCommandRejectsBackgroundOperator);
