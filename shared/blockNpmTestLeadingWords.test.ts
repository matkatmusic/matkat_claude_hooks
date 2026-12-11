import { test } from "node:test";
import { strict as assert } from "node:assert";
import { countFlagWords, removeLeadingWords } from "./blockNpmTestLeadingWords.ts";

test("countFlagWords: counts leading flags", () => {
    // three flags then a plain word
    const words = ["-a", "--bb", "-c", "run"];
    // count the flags from the first word
    const flagCount = countFlagWords(words, 0);
    // all three flags are counted
    assert.equal(flagCount, 3);
});

test("countFlagWords: no flag gives zero", () => {
    // the first word is not a flag
    const words = ["run", "-a"];
    // count the flags from the first word
    const flagCount = countFlagWords(words, 0);
    // no flag is counted
    assert.equal(flagCount, 0);
});

test("countFlagWords: all flags stops at the end of the list", () => {
    // every word is a flag
    const words = ["-a", "-b"];
    // count the flags from the first word
    const flagCount = countFlagWords(words, 0);
    // the count stops at the end of the list
    assert.equal(flagCount, 2);
});

test("countFlagWords: counts from the start index", () => {
    // flags stand after a plain word
    const words = ["run", "-a", "-b", "x"];
    // count the flags from the second word
    const flagCount = countFlagWords(words, 1);
    // only the flags after the start are counted
    assert.equal(flagCount, 2);
});

test("countFlagWords: start at the end gives zero", () => {
    // the start index is the list length
    const words = ["-a"];
    // count the flags from the end
    const flagCount = countFlagWords(words, 1);
    // nothing is left to count
    assert.equal(flagCount, 0);
});

test("removeLeadingWords: plain command stays", () => {
    // a plain command
    const words = ["ls", "-la"];
    // remove the leading words
    const remainingWords = removeLeadingWords(words);
    // the command stays the same
    assert.deepEqual(remainingWords, ["ls", "-la"]);
});

test("removeLeadingWords: empty list", () => {
    // an empty list
    const words: string[] = [];
    // remove the leading words
    const remainingWords = removeLeadingWords(words);
    // the result is empty
    assert.deepEqual(remainingWords, []);
});

test("removeLeadingWords: chain of wrappers", () => {
    // an env wrapper, an assignment, and nohup before the command
    const words = ["env", "FOO=1", "nohup", "npm", "test"];
    // remove the leading words
    const remainingWords = removeLeadingWords(words);
    // only the command stays
    assert.deepEqual(remainingWords, ["npm", "test"]);
});

test("removeLeadingWords: every word skipped", () => {
    // a list with only an assignment
    const words = ["FOO=1"];
    // remove the leading words
    const remainingWords = removeLeadingWords(words);
    // nothing stays
    assert.deepEqual(remainingWords, []);
});

test("removeLeadingWords: command -v stays", () => {
    // command with the flag that only prints a location
    const words = ["command", "-v", "npm"];
    // remove the leading words
    const remainingWords = removeLeadingWords(words);
    // the whole list stays
    assert.deepEqual(remainingWords, ["command", "-v", "npm"]);
});
