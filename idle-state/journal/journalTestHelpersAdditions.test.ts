import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { LogLine } from "./journalTypes.ts";
import { buildAdditions, createLocalLine, createTimestamp, createTitleLine, createTwoDateLog, createTypedPromptLine, getFirstItemTime, getSessionId } from "./journalTestHelpers.ts";

function test_buildAdditionsMakesOneAdditionForOnePromptOnOneDate(): void {
    // make a log with a title and one typed prompt, and ask for that prompt
    const lines = [createTitleLine("my chat"), createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    const additions = buildAdditions(lines, ["fix the page"]);
    // there is one addition with the local date of the prompt
    assert.equal(additions.length, 1);
    assert.equal(additions[0].date, "2030-01-01");
}

function test_buildAdditionsUsesTheTitleAsTheSessionName(): void {
    // make a log with a title and one typed prompt, and ask for that prompt
    const lines = [createTitleLine("my chat"), createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    const additions = buildAdditions(lines, ["fix the page"]);
    // the session holds the fixed session id and the title
    assert.equal(additions[0].session.sessionId, getSessionId());
    assert.equal(additions[0].session.sessionName, "my chat");
}

function test_buildAdditionsMakesAnItemWithTheTimeOfThePrompt(): void {
    // make a log with a title and one typed prompt, and ask for that prompt
    const lines = [createTitleLine("my chat"), createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    const additions = buildAdditions(lines, ["fix the page"]);
    // the item has the local time of the prompt
    assert.equal(additions[0].session.items[0].time, "09:05");
}

function test_buildAdditionsSplitsPromptsOfTwoDatesIntoTwoAdditions(): void {
    // use the log with one prompt before midnight and one after
    const additions = buildAdditions(createTwoDateLog(), ["late work", "early work"]);
    // there are two additions, one for each date, in prompt order
    assert.deepEqual([additions[0].date, additions[1].date], ["2030-01-01", "2030-01-02"]);
}

function test_buildAdditionsReturnsNoAdditionsForNoPromptStarts(): void {
    // call the function with no prompt starts
    const additions = buildAdditions(createTwoDateLog(), []);
    // there is no addition
    assert.deepEqual(additions, []);
}

function test_buildAdditionsThrowsWhenNoPromptHasTheWantedStart(): void {
    // make a log with one prompt
    const lines = [createTitleLine("my chat"), createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    // asking for a start that no prompt has throws
    assert.throws(buildAdditions.bind(null, lines, ["something else"]));
}

function test_getFirstItemTimeReturnsTheTimeOfTheWantedPrompt(): void {
    // make one typed prompt at 09:05
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    // the time of the first item is 09:05
    assert.equal(getFirstItemTime(lines, "fix the page"), "09:05");
}

function test_getFirstItemTimeKeepsALeadingZeroForMidnight(): void {
    // make one typed prompt at 00:07
    const lines = [createTypedPromptLine(createTimestamp(2, 0, 7), "early work")];
    // the time keeps both leading zeros
    assert.equal(getFirstItemTime(lines, "early work"), "00:07");
}

function test_getFirstItemTimeUsesThePromptThatMatchesNotTheFirstPrompt(): void {
    // make two typed prompts and ask for the second
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 5), "first job"), createTypedPromptLine(createTimestamp(1, 9, 40), "second job")];
    // the time is the time of the second prompt
    assert.equal(getFirstItemTime(lines, "second job"), "09:40");
}

function test_getFirstItemTimeThrowsWhenNoPromptHasTheWantedStart(): void {
    // make one typed prompt
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    // asking for a start that no prompt has throws
    assert.throws(getFirstItemTime.bind(null, lines, "something else"));
}

// function test_createLocalLineIsALocalUserLineWithTheGivenContent(): void {
//     // call the function
//     const line = createLocalLine("hello") as LogLine;
//     // the line is a user line from a local source with that content
//     assert.equal(line.type, "user");
//     assert.equal(line.rowSource, "local");
//     assert.equal(line.message?.content, "hello");
// }

// function test_createLocalLineHasNoOrigin(): void {
//     // call the function
//     const line = createLocalLine("hello") as LogLine;
//     // a built-in command has no origin
//     assert.equal(line.origin, undefined);
// }

// function test_createLocalLineUsesNineOClockOnDayOne(): void {
//     // call the function
//     const line = createLocalLine("hello") as LogLine;
//     // the timestamp is the same as createTimestamp(1, 9, 0)
//     assert.equal(line.timestamp, createTimestamp(1, 9, 0));
// }

// function test_createLocalLineKeepsEmptyContent(): void {
//     // call the function with empty content
//     const line = createLocalLine("") as LogLine;
//     // the content stays empty
//     assert.equal(line.message?.content, "");
// }

test("buildAdditions makes one addition for one prompt on one date", test_buildAdditionsMakesOneAdditionForOnePromptOnOneDate);
test("buildAdditions uses the title as the session name", test_buildAdditionsUsesTheTitleAsTheSessionName);
test("buildAdditions makes an item with the time of the prompt", test_buildAdditionsMakesAnItemWithTheTimeOfThePrompt);
test("buildAdditions splits prompts of two dates into two additions", test_buildAdditionsSplitsPromptsOfTwoDatesIntoTwoAdditions);
test("buildAdditions returns no additions for no prompt starts", test_buildAdditionsReturnsNoAdditionsForNoPromptStarts);
test("buildAdditions throws when no prompt has the wanted start", test_buildAdditionsThrowsWhenNoPromptHasTheWantedStart);
test("getFirstItemTime returns the time of the wanted prompt", test_getFirstItemTimeReturnsTheTimeOfTheWantedPrompt);
test("getFirstItemTime keeps a leading zero for midnight", test_getFirstItemTimeKeepsALeadingZeroForMidnight);
test("getFirstItemTime uses the prompt that matches, not the first prompt", test_getFirstItemTimeUsesThePromptThatMatchesNotTheFirstPrompt);
test("getFirstItemTime throws when no prompt has the wanted start", test_getFirstItemTimeThrowsWhenNoPromptHasTheWantedStart);
// test("createLocalLine is a local user line with the given content", test_createLocalLineIsALocalUserLineWithTheGivenContent);
// test("createLocalLine has no origin", test_createLocalLineHasNoOrigin);
// test("createLocalLine uses nine o'clock on day one", test_createLocalLineUsesNineOClockOnDayOne);
// test("createLocalLine keeps empty content", test_createLocalLineKeepsEmptyContent);
