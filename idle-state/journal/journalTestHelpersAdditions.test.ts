import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { LogLine } from "./journalTypes.ts";
import { buildAdditions, createLocalLine, createTimestamp, createTitleLine, createTwoDateLog, createTypedPromptLine, getFirstItemTime, getSessionId } from "./journalTestHelpers.ts";

test("buildAdditions makes one addition for one prompt on one date", () => {
    // make a log with a title and one typed prompt, and ask for that prompt
    const lines = [createTitleLine("my chat"), createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    const additions = buildAdditions(lines, ["fix the page"]);
    // there is one addition with the local date of the prompt
    assert.equal(additions.length, 1);
    assert.equal(additions[0].date, "2030-01-01");
});

test("buildAdditions uses the title as the session name", () => {
    // make a log with a title and one typed prompt, and ask for that prompt
    const lines = [createTitleLine("my chat"), createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    const additions = buildAdditions(lines, ["fix the page"]);
    // the session holds the fixed session id and the title
    assert.equal(additions[0].session.sessionId, getSessionId());
    assert.equal(additions[0].session.sessionName, "my chat");
});

test("buildAdditions makes an item with the time of the prompt", () => {
    // make a log with a title and one typed prompt, and ask for that prompt
    const lines = [createTitleLine("my chat"), createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    const additions = buildAdditions(lines, ["fix the page"]);
    // the item has the local time of the prompt
    assert.equal(additions[0].session.items[0].time, "09:05");
});

test("buildAdditions splits prompts of two dates into two additions", () => {
    // use the log with one prompt before midnight and one after
    const additions = buildAdditions(createTwoDateLog(), ["late work", "early work"]);
    // there are two additions, one for each date, in prompt order
    assert.deepEqual([additions[0].date, additions[1].date], ["2030-01-01", "2030-01-02"]);
});

test("buildAdditions returns no additions for no prompt starts", () => {
    // call the function with no prompt starts
    const additions = buildAdditions(createTwoDateLog(), []);
    // there is no addition
    assert.deepEqual(additions, []);
});

test("buildAdditions throws when no prompt has the wanted start", () => {
    // make a log with one prompt
    const lines = [createTitleLine("my chat"), createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    // asking for a start that no prompt has throws
    assert.throws(buildAdditions.bind(null, lines, ["something else"]));
});

test("getFirstItemTime returns the time of the wanted prompt", () => {
    // make one typed prompt at 09:05
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    // the time of the first item is 09:05
    assert.equal(getFirstItemTime(lines, "fix the page"), "09:05");
});

test("getFirstItemTime keeps a leading zero for midnight", () => {
    // make one typed prompt at 00:07
    const lines = [createTypedPromptLine(createTimestamp(2, 0, 7), "early work")];
    // the time keeps both leading zeros
    assert.equal(getFirstItemTime(lines, "early work"), "00:07");
});

test("getFirstItemTime uses the prompt that matches, not the first prompt", () => {
    // make two typed prompts and ask for the second
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 5), "first job"), createTypedPromptLine(createTimestamp(1, 9, 40), "second job")];
    // the time is the time of the second prompt
    assert.equal(getFirstItemTime(lines, "second job"), "09:40");
});

test("getFirstItemTime throws when no prompt has the wanted start", () => {
    // make one typed prompt
    const lines = [createTypedPromptLine(createTimestamp(1, 9, 5), "fix the page")];
    // asking for a start that no prompt has throws
    assert.throws(getFirstItemTime.bind(null, lines, "something else"));
});

// test("createLocalLine is a local user line with the given content", () => {
//     // call the function
//     const line = createLocalLine("hello") as LogLine;
//     // the line is a user line from a local source with that content
//     assert.equal(line.type, "user");
//     assert.equal(line.rowSource, "local");
//     assert.equal(line.message?.content, "hello");
// });

// test("createLocalLine has no origin", () => {
//     // call the function
//     const line = createLocalLine("hello") as LogLine;
//     // a built-in command has no origin
//     assert.equal(line.origin, undefined);
// });

// test("createLocalLine uses nine o'clock on day one", () => {
//     // call the function
//     const line = createLocalLine("hello") as LogLine;
//     // the timestamp is the same as createTimestamp(1, 9, 0)
//     assert.equal(line.timestamp, createTimestamp(1, 9, 0));
// });

// test("createLocalLine keeps empty content", () => {
//     // call the function with empty content
//     const line = createLocalLine("") as LogLine;
//     // the content stays empty
//     assert.equal(line.message?.content, "");
// });
