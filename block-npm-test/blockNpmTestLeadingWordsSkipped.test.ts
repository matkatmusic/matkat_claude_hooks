import { test } from "node:test";
import { strict as assert } from "node:assert";
import { countSkippedWords } from "../shared/blockNpmTestLeadingWords.ts";

function test_countSkippedWordsAssignment() {
    // an assignment word
    const words = ["FOO=bar", "ls"];
    // count the skipped words
    const skippedCount = countSkippedWords(words, 0);
    // the assignment is one word
    assert.equal(skippedCount, 1);
}

test("countSkippedWords: assignment skips one word", test_countSkippedWordsAssignment);

function test_countSkippedWordsAssignmentWithPathValue() {
    // an assignment whose value is a path to a wrapper
    const words = ["FOO=/usr/bin/env", "ls"];
    // count the skipped words
    const skippedCount = countSkippedWords(words, 0);
    // the path value does not change the count
    assert.equal(skippedCount, 1);
}

test("countSkippedWords: assignment with a path value skips one word", test_countSkippedWordsAssignmentWithPathValue);

function test_countSkippedWordsShellKeyword() {
    // a shell keyword before a command
    const words = ["if", "npm", "test"];
    // count the skipped words
    const skippedCount = countSkippedWords(words, 0);
    // the keyword is one word
    assert.equal(skippedCount, 1);
}

test("countSkippedWords: shell keyword skips one word", test_countSkippedWordsShellKeyword);

function test_countSkippedWordsPlainCommand() {
    // a plain command
    const words = ["ls", "-la"];
    // count the skipped words
    const skippedCount = countSkippedWords(words, 0);
    // nothing is skipped
    assert.equal(skippedCount, 0);
}

test("countSkippedWords: plain command skips nothing", test_countSkippedWordsPlainCommand);

function test_countSkippedWordsWrapperByFullPath() {
    // env called by its full path
    const words = ["/usr/bin/env", "ls"];
    // count the skipped words
    const skippedCount = countSkippedWords(words, 0);
    // the wrapper is one word
    assert.equal(skippedCount, 1);
}

test("countSkippedWords: wrapper by full path", test_countSkippedWordsWrapperByFullPath);

function test_countSkippedWordsWrapperFlagWithValue() {
    // env with a flag that takes a value
    const words = ["env", "-u", "HOME", "ls"];
    // count the skipped words
    const skippedCount = countSkippedWords(words, 0);
    // env, the flag, and the value are skipped
    assert.equal(skippedCount, 3);
}

test("countSkippedWords: wrapper flag value is skipped", test_countSkippedWordsWrapperFlagWithValue);

function test_countSkippedWordsEnvSplitFlagTakesNoValue() {
    // env -S, whose value is a command
    const words = ["env", "-S", "ls"];
    // count the skipped words
    const skippedCount = countSkippedWords(words, 0);
    // only env and the flag are skipped
    assert.equal(skippedCount, 2);
}

test("countSkippedWords: env -S does not skip a value", test_countSkippedWordsEnvSplitFlagTakesNoValue);

function test_countSkippedWordsCommandQueryFlag() {
    // command with the flag that only prints a location
    const words = ["command", "-v", "npm"];
    // count the skipped words
    const skippedCount = countSkippedWords(words, 0);
    // nothing is skipped
    assert.equal(skippedCount, 0);
}

test("countSkippedWords: command -v skips nothing", test_countSkippedWordsCommandQueryFlag);

function test_countSkippedWordsCommandWithOtherFlag() {
    // command with a flag that does not print a location
    const words = ["command", "-p", "ls"];
    // count the skipped words
    const skippedCount = countSkippedWords(words, 0);
    // command and the flag are skipped
    assert.equal(skippedCount, 2);
}

test("countSkippedWords: command -p skips two words", test_countSkippedWordsCommandWithOtherFlag);
