import { test } from "node:test";
import { strict as assert } from "node:assert";
import { countFlagWords, removeLeadingWords } from "./blockNpmTestLeadingWords.ts";

function test_countFlagWordsCountsLeadingFlags() {
    // three flags then a plain word
    const words = ["-a", "--bb", "-c", "run"];
    // count the flags from the first word
    const flagCount = countFlagWords(words, 0);
    // all three flags are counted
    assert.equal(flagCount, 3);
}

test("countFlagWords: counts leading flags", test_countFlagWordsCountsLeadingFlags);

function test_countFlagWordsReturnsZeroWithoutFlag() {
    // the first word is not a flag
    const words = ["run", "-a"];
    // count the flags from the first word
    const flagCount = countFlagWords(words, 0);
    // no flag is counted
    assert.equal(flagCount, 0);
}

test("countFlagWords: no flag gives zero", test_countFlagWordsReturnsZeroWithoutFlag);

function test_countFlagWordsStopsAtWholeList() {
    // every word is a flag
    const words = ["-a", "-b"];
    // count the flags from the first word
    const flagCount = countFlagWords(words, 0);
    // the count stops at the end of the list
    assert.equal(flagCount, 2);
}

test("countFlagWords: all flags stops at the end of the list", test_countFlagWordsStopsAtWholeList);

function test_countFlagWordsStartingInTheMiddle() {
    // flags stand after a plain word
    const words = ["run", "-a", "-b", "x"];
    // count the flags from the second word
    const flagCount = countFlagWords(words, 1);
    // only the flags after the start are counted
    assert.equal(flagCount, 2);
}

test("countFlagWords: counts from the start index", test_countFlagWordsStartingInTheMiddle);

function test_countFlagWordsStartAtEndOfList() {
    // the start index is the list length
    const words = ["-a"];
    // count the flags from the end
    const flagCount = countFlagWords(words, 1);
    // nothing is left to count
    assert.equal(flagCount, 0);
}

test("countFlagWords: start at the end gives zero", test_countFlagWordsStartAtEndOfList);

function test_removeLeadingWordsKeepsPlainCommand() {
    // a plain command
    const words = ["ls", "-la"];
    // remove the leading words
    const remainingWords = removeLeadingWords(words);
    // the command stays the same
    assert.deepEqual(remainingWords, ["ls", "-la"]);
}

test("removeLeadingWords: plain command stays", test_removeLeadingWordsKeepsPlainCommand);

function test_removeLeadingWordsEmptyList() {
    // an empty list
    const words: string[] = [];
    // remove the leading words
    const remainingWords = removeLeadingWords(words);
    // the result is empty
    assert.deepEqual(remainingWords, []);
}

test("removeLeadingWords: empty list", test_removeLeadingWordsEmptyList);

function test_removeLeadingWordsChainOfWrappers() {
    // an env wrapper, an assignment, and nohup before the command
    const words = ["env", "FOO=1", "nohup", "npm", "test"];
    // remove the leading words
    const remainingWords = removeLeadingWords(words);
    // only the command stays
    assert.deepEqual(remainingWords, ["npm", "test"]);
}

test("removeLeadingWords: chain of wrappers", test_removeLeadingWordsChainOfWrappers);

function test_removeLeadingWordsEveryWordSkipped() {
    // a list with only an assignment
    const words = ["FOO=1"];
    // remove the leading words
    const remainingWords = removeLeadingWords(words);
    // nothing stays
    assert.deepEqual(remainingWords, []);
}

test("removeLeadingWords: every word skipped", test_removeLeadingWordsEveryWordSkipped);

function test_removeLeadingWordsStopsAtLocationQuery() {
    // command with the flag that only prints a location
    const words = ["command", "-v", "npm"];
    // remove the leading words
    const remainingWords = removeLeadingWords(words);
    // the whole list stays
    assert.deepEqual(remainingWords, ["command", "-v", "npm"]);
}

test("removeLeadingWords: command -v stays", test_removeLeadingWordsStopsAtLocationQuery);
