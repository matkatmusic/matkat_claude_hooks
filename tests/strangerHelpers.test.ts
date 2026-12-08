import assert from "node:assert/strict";
import { test } from "node:test";
import { findSnippet, formatOneLine, listFilesWithSuffix, wrapShellWord } from "./strangerHelpers.ts";

function testWrapShellWordQuotesSingleQuote() {
    assert.equal(wrapShellWord("a'b"), "'a'\\''b'");
}

test("wrapShellWord quotes a single quote", testWrapShellWordQuotesSingleQuote);

function testFindSnippetReturnsUndefinedWithoutNeedleAndTextAroundItWithIt() {
    assert.equal(findSnippet("abc", "x"), undefined);
    assert.equal(findSnippet("abc", "b"), "abc");
}

test("findSnippet returns undefined without the needle and text around it with it", testFindSnippetReturnsUndefinedWithoutNeedleAndTextAroundItWithIt);

function testFormatOneLineJoinsWordsWithOneSpace() {
    assert.equal(formatOneLine("  a \n b\t c "), "a b c");
}

test("formatOneLine joins words with one space", testFormatOneLineJoinsWordsWithOneSpace);

function testListFilesWithSuffixReturnsEmptyListForMissingFolder() {
    assert.deepEqual(listFilesWithSuffix("/no/such/stranger/folder", ".json"), []);
}

test("listFilesWithSuffix returns an empty list for a missing folder", testListFilesWithSuffixReturnsEmptyListForMissingFolder);
