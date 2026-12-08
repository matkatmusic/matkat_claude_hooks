// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isSafeTestCommand } from "./blockNpmTestSafe.ts";

function test_isSafeTestCommandAcceptsOneTestRunner() {
    // Step: give one plain test command.
    const isSafe = isSafeTestCommand("npm test");
    // Step: the command is safe.
    assert.equal(isSafe, true);
}

test("isSafeTestCommand: one test runner is safe", test_isSafeTestCommandAcceptsOneTestRunner);

function test_isSafeTestCommandAcceptsEmptyCommand() {
    // Step: give an empty command.
    const isSafe = isSafeTestCommand("");
    // Step: an empty segment counts as a folder command, so it is safe.
    assert.equal(isSafe, true);
}

test("isSafeTestCommand: empty command is safe", test_isSafeTestCommandAcceptsEmptyCommand);

function test_isSafeTestCommandAcceptsCdBeforeTest() {
    // Step: give a cd, then a test, joined with &&.
    const isSafe = isSafeTestCommand("cd /Users/x/project && npm test");
    // Step: the command is safe.
    assert.equal(isSafe, true);
}

test("isSafeTestCommand: cd then test is safe", test_isSafeTestCommandAcceptsCdBeforeTest);

function test_isSafeTestCommandAcceptsMkdirBeforeTest() {
    // Step: give a mkdir, then a test, joined with a semicolon.
    const isSafe = isSafeTestCommand("mkdir out; bun test");
    // Step: the command is safe.
    assert.equal(isSafe, true);
}

test("isSafeTestCommand: mkdir then test is safe", test_isSafeTestCommandAcceptsMkdirBeforeTest);

function test_isSafeTestCommandAcceptsNewlineSeparator() {
    // Step: give a cd and a test on two lines.
    const isSafe = isSafeTestCommand("cd /x\nnpm test");
    // Step: the new line splits the segments, and both are safe.
    assert.equal(isSafe, true);
}

test("isSafeTestCommand: newline splits segments", test_isSafeTestCommandAcceptsNewlineSeparator);

function test_isSafeTestCommandAcceptsErrorRedirectToOutput() {
    // Step: give a test command that ends with 2>&1.
    const isSafe = isSafeTestCommand("npm test 2>&1");
    // Step: the 2>&1 is removed before the check, so the command is safe.
    assert.equal(isSafe, true);
}

test("isSafeTestCommand: 2>&1 at the end is safe", test_isSafeTestCommandAcceptsErrorRedirectToOutput);

function test_isSafeTestCommandRejectsErrorRedirectGluedToWord() {
    // Step: give a test command where 2>&1 touches a letter.
    const isSafe = isSafeTestCommand("npm test 2>&1x");
    // Step: the redirect stays in the text, so the command is not safe.
    assert.equal(isSafe, false);
}

test("isSafeTestCommand: 2>&1 glued to a word is not safe", test_isSafeTestCommandRejectsErrorRedirectGluedToWord);

function test_isSafeTestCommandAcceptsAssignmentWithoutQuote() {
    // Step: give a test command with a plain VAR=value before it.
    const isSafe = isSafeTestCommand("CI=1 npm test");
    // Step: the command is safe.
    assert.equal(isSafe, true);
}

test("isSafeTestCommand: plain assignment before test is safe", test_isSafeTestCommandAcceptsAssignmentWithoutQuote);

function test_isSafeTestCommandRejectsQuotedAssignment() {
    // Step: give a test command with a quoted VAR value before it.
    const isSafe = isSafeTestCommand("FOO='a b' npm test");
    // Step: a quoted value can hide a command, so the command is not safe.
    assert.equal(isSafe, false);
}

test("isSafeTestCommand: quoted assignment is not safe", test_isSafeTestCommandRejectsQuotedAssignment);

function test_isSafeTestCommandRejectsQuotedAssignmentAfterPlainOne() {
    // Step: give a plain assignment, then a quoted assignment, then a test.
    const isSafe = isSafeTestCommand("A=1 B='x' npm test");
    // Step: the quoted assignment is found, so the command is not safe.
    assert.equal(isSafe, false);
}

test("isSafeTestCommand: quoted assignment after a plain one is not safe", test_isSafeTestCommandRejectsQuotedAssignmentAfterPlainOne);

function test_isSafeTestCommandRejectsNonTestCommand() {
    // Step: give a command that is not a test runner.
    const isSafe = isSafeTestCommand("rm -rf build");
    // Step: the command is not safe.
    assert.equal(isSafe, false);
}

test("isSafeTestCommand: non test command is not safe", test_isSafeTestCommandRejectsNonTestCommand);

function test_isSafeTestCommandRejectsNpmScriptThatIsNotATest() {
    // Step: give an npm script that builds, not tests.
    const isSafe = isSafeTestCommand("npm run build");
    // Step: the command is not safe.
    assert.equal(isSafe, false);
}

test("isSafeTestCommand: npm run build is not safe", test_isSafeTestCommandRejectsNpmScriptThatIsNotATest);

function test_isSafeTestCommandRejectsDangerousCommandAfterTest() {
    // Step: give a test, then a delete, joined with &&.
    const isSafe = isSafeTestCommand("npm test && rm -rf x");
    // Step: the second segment is not safe, so the command is not safe.
    assert.equal(isSafe, false);
}

test("isSafeTestCommand: one bad segment makes the command unsafe", test_isSafeTestCommandRejectsDangerousCommandAfterTest);

function test_isSafeTestCommandRejectsCommandAfterErrorRedirect() {
    // Step: give a test with 2>&1, then a delete glued with a semicolon.
    const isSafe = isSafeTestCommand("npm test 2>&1;rm f");
    // Step: the semicolon still splits the segments, so the command is not safe.
    assert.equal(isSafe, false);
}

test("isSafeTestCommand: command after 2>&1 and semicolon is not safe", test_isSafeTestCommandRejectsCommandAfterErrorRedirect);

function test_isSafeTestCommandRejectsPipe() {
    // Step: give a test command piped to another command.
    const isSafe = isSafeTestCommand("npm test | tail -5");
    // Step: the pipe is a shell operator, so the command is not safe.
    assert.equal(isSafe, false);
}

test("isSafeTestCommand: pipe is not safe", test_isSafeTestCommandRejectsPipe);

function test_isSafeTestCommandRejectsFileRedirect() {
    // Step: give a test command that writes to a file.
    const isSafe = isSafeTestCommand("npm test > out.log");
    // Step: the redirect is a shell operator, so the command is not safe.
    assert.equal(isSafe, false);
}

test("isSafeTestCommand: file redirect is not safe", test_isSafeTestCommandRejectsFileRedirect);

function test_isSafeTestCommandRejectsCommandSubstitution() {
    // Step: give a test command with a command inside $( ).
    const isSafe = isSafeTestCommand("npm test $(rm x)");
    // Step: the parentheses are shell operators, so the command is not safe.
    assert.equal(isSafe, false);
}

test("isSafeTestCommand: command substitution is not safe", test_isSafeTestCommandRejectsCommandSubstitution);

function test_isSafeTestCommandRejectsBackslash() {
    // Step: give a test command that has a backslash.
    const isSafe = isSafeTestCommand("npm te\\st");
    // Step: the backslash is a shell operator, so the command is not safe.
    assert.equal(isSafe, false);
}

test("isSafeTestCommand: backslash is not safe", test_isSafeTestCommandRejectsBackslash);

function test_isSafeTestCommandRejectsBackgroundOperator() {
    // Step: give a test command that ends with a single &.
    const isSafe = isSafeTestCommand("npm test &");
    // Step: the single & is a shell operator, so the command is not safe.
    assert.equal(isSafe, false);
}

test("isSafeTestCommand: single ampersand is not safe", test_isSafeTestCommandRejectsBackgroundOperator);
