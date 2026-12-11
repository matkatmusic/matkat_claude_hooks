import { test } from "node:test";
import { strict as assert } from "node:assert";
import { renderJournal } from "./renderJournal.ts";
import {
    assertAdditionsThrow,
    assertHasLines,
    assertLacksText,
    buildJournal,
    createAddition,
    createEntry,
    createFirstAddition,
    createSecondDateAddition,
    renderAdditions,
} from "./journalAdditionTestHelpers.ts";

// function test_renderAdditionsReturnsTheRenderOfTheBuiltJournal(): void {
//     // render two additions with the function
//     const additions = [createFirstAddition(), createSecondDateAddition()];
//     const diagram = renderAdditions(additions);
//     // the result is the same text as the render of the journal built from the same additions
//     assert.equal(diagram, renderJournal(buildJournal(additions)));
// }

// function test_renderAdditionsHoldsTheTimeAndSentenceOfAnEntry(): void {
//     // render one addition
//     const diagram = renderAdditions([createFirstAddition()]);
//     // the diagram has the time and the sentence of the entry
//     assert.ok(diagram.includes("09:05 Did the first thing."));
// }

function test_renderAdditionsReturnsTextForNoAdditions(): void {
    // render an empty list
    const diagram = renderAdditions([]);
    // the result is text and has no entry box
    assert.equal(typeof diagram, "string");
    assert.equal(diagram.includes("Did the first thing."), false);
}

// function test_assertHasLinesPassesWhenEveryWantedLineIsInTheDiagram(): void {
//     // a diagram of three lines and two of them wanted
//     const diagram = "one\ntwo\nthree";
//     // the function does not throw
//     assert.doesNotThrow(assertHasLines.bind(null, diagram, ["one", "three"]));
// }

// function test_assertHasLinesPassesForAnEmptyWantedList(): void {
//     // no wanted lines the function does not throw for any diagram
//     assert.doesNotThrow(assertHasLines.bind(null, "one", []));
// }

// function test_assertHasLinesThrowsWhenAWantedLineIsMissing(): void {
//     // a diagram that has no line four
//     const diagram = "one\ntwo\nthree";
//     // the function throws
//     assert.throws(assertHasLines.bind(null, diagram, ["one", "four"]));
// }

// function test_assertHasLinesThrowsWhenTheWantedTextIsOnlyPartOfALine(): void {
//     // a diagram whose only line is longer than the wanted text
//     const diagram = "one two";
//     // the function throws, because a whole line must match
//     assert.throws(assertHasLines.bind(null, diagram, ["one"]));
// }

// function test_assertLacksTextPassesWhenTheTextIsNotInTheDiagram(): void {
//     // a diagram that has no word apple the function does not throw
//     assert.doesNotThrow(assertLacksText.bind(null, "one two", "apple"));
// }

// function test_assertLacksTextThrowsWhenTheTextIsInTheDiagram(): void {
//     // a diagram that has the word two the function throws
//     assert.throws(assertLacksText.bind(null, "one two", "two"));
// }

// function test_assertLacksTextThrowsForAnEmptyTextBecauseEveryDiagramHoldsIt(): void {
//     // the empty text is part of every text the function throws
//     assert.throws(assertLacksText.bind(null, "one two", ""));
// }

// function test_assertAdditionsThrowPassesWhenTheBuildThrowsAMatchingError(): void {
//     // two additions whose session ids share the first 8 characters
//     const entry = createEntry("09:05", "Did a task.");
//     const first = createAddition("2030-01-01", "aaaaaaaa-1111", "09:00", entry);
//     const clash = createAddition("2030-01-01", "aaaaaaaa-9999", "09:00", entry);
//     // the function does not throw when the pattern matches the error
//     assert.doesNotThrow(assertAdditionsThrow.bind(null, [first, clash], /sessionId/));
// }

// function test_assertAdditionsThrowThrowsWhenTheBuildDoesNotThrow(): void {
//     // one good addition builds without an error the function throws, because it expected an error
//     assert.throws(assertAdditionsThrow.bind(null, [createFirstAddition()], /sessionId/));
// }

// function test_assertAdditionsThrowThrowsWhenTheErrorDoesNotMatchThePattern(): void {
//     // two additions that make an error
//     const entry = createEntry("09:05", "Did a task.");
//     const first = createAddition("2030-01-01", "aaaaaaaa-1111", "09:00", entry);
//     const clash = createAddition("2030-01-01", "aaaaaaaa-9999", "09:00", entry);
//     // the function throws, because the pattern does not match the error
//     assert.throws(assertAdditionsThrow.bind(null, [first, clash], /^no error has this text$/));
// }

// test("renderAdditions returns the render of the built journal", test_renderAdditionsReturnsTheRenderOfTheBuiltJournal);
// test("renderAdditions holds the time and sentence of an entry", test_renderAdditionsHoldsTheTimeAndSentenceOfAnEntry);
test("renderAdditions returns text for no additions", test_renderAdditionsReturnsTextForNoAdditions);
// test("assertHasLines passes when every wanted line is in the diagram", test_assertHasLinesPassesWhenEveryWantedLineIsInTheDiagram);
// test("assertHasLines passes for an empty wanted list", test_assertHasLinesPassesForAnEmptyWantedList);
// test("assertHasLines throws when a wanted line is missing", test_assertHasLinesThrowsWhenAWantedLineIsMissing);
// test("assertHasLines throws when the wanted text is only part of a line", test_assertHasLinesThrowsWhenTheWantedTextIsOnlyPartOfALine);
// test("assertLacksText passes when the text is not in the diagram", test_assertLacksTextPassesWhenTheTextIsNotInTheDiagram);
// test("assertLacksText throws when the text is in the diagram", test_assertLacksTextThrowsWhenTheTextIsInTheDiagram);
// test("assertLacksText throws for an empty text", test_assertLacksTextThrowsForAnEmptyTextBecauseEveryDiagramHoldsIt);
// test("assertAdditionsThrow passes when the build throws a matching error", test_assertAdditionsThrowPassesWhenTheBuildThrowsAMatchingError);
// test("assertAdditionsThrow throws when the build does not throw", test_assertAdditionsThrowThrowsWhenTheBuildDoesNotThrow);
// test("assertAdditionsThrow throws when the error does not match the pattern", test_assertAdditionsThrowThrowsWhenTheErrorDoesNotMatchThePattern);
