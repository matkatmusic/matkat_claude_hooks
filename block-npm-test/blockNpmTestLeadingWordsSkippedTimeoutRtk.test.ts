import { test } from "node:test";
import { strict as assert } from "node:assert";
import { countSkippedWords } from "../shared/blockNpmTestLeadingWords.ts";

function test_countSkippedWordsTimeoutSkipsTimeLimit() {
    // timeout with a time limit
    const words = ["timeout", "5", "ls"];
    // count the skipped words
    const skippedCount = countSkippedWords(words, 0);
    // timeout and the time limit are skipped
    assert.equal(skippedCount, 2);
}

test("countSkippedWords: timeout skips the time limit", test_countSkippedWordsTimeoutSkipsTimeLimit);

function test_countSkippedWordsTimeoutFlagWithValue() {
    // timeout with a flag that takes a value
    const words = ["timeout", "-k", "1", "5", "ls"];
    // count the skipped words
    const skippedCount = countSkippedWords(words, 0);
    // timeout, the flag, its value, and the time limit are skipped
    assert.equal(skippedCount, 4);
}

test("countSkippedWords: timeout flag value and time limit", test_countSkippedWordsTimeoutFlagWithValue);

function test_countSkippedWordsRtkWithoutSubcommand() {
    // rtk before a command it does not run
    const words = ["rtk", "ls"];
    // count the skipped words
    const skippedCount = countSkippedWords(words, 0);
    // only rtk is skipped
    assert.equal(skippedCount, 1);
}

test("countSkippedWords: rtk alone skips one word", test_countSkippedWordsRtkWithoutSubcommand);

function test_countSkippedWordsRtkRunningSubcommand() {
    // rtk with flags, a running subcommand, and a flag of the subcommand
    const words = ["rtk", "-v", "proxy", "-x", "npm"];
    // count the skipped words
    const skippedCount = countSkippedWords(words, 0);
    // rtk, its flag, the subcommand, and its flag are skipped
    assert.equal(skippedCount, 4);
}

test("countSkippedWords: rtk running subcommand", test_countSkippedWordsRtkRunningSubcommand);

function test_countSkippedWordsRtkAtEndOfList() {
    // rtk is the only word
    const words = ["rtk"];
    // count the skipped words
    const skippedCount = countSkippedWords(words, 0);
    // rtk is skipped
    assert.equal(skippedCount, 1);
}

test("countSkippedWords: rtk as the last word", test_countSkippedWordsRtkAtEndOfList);
