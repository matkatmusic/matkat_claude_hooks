import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readdirSync, realpathSync, statSync } from "node:fs";
import { createFolder, createTimestamp, getSessionId } from "./journalTestHelpers.ts";

// function test_getSessionIdReturnsTheFixedSessionId(): void {
//     // call the function
//     const sessionId = getSessionId();
//     // the id is the fixed text
//     assert.equal(sessionId, "abcdef12-0000-0000-0000-000000000000");
// }

// function test_getSessionIdStartsWithEightHexCharacters(): void {
//     // call the function
//     const sessionId = getSessionId();
//     // the first eight characters are hex, as the journal needs
//     assert.match(sessionId, /^[0-9a-f]{8}/);
// }

// function test_createFolderMakesAnExistingFolder(): void {
//     // call the function
//     const folder = createFolder();
//     // the path exists and is a folder
//     assert.equal(statSync(folder).isDirectory(), true);
// }

// function test_createFolderMakesAnEmptyFolder(): void {
//     // call the function
//     const folder = createFolder();
//     // the folder holds no file
//     assert.deepEqual(readdirSync(folder), []);
// }

// function test_createFolderReturnsAPathWithNoSymbolicLink(): void {
//     // call the function
//     const folder = createFolder();
//     // the real path is the same as the returned path
//     assert.equal(realpathSync(folder), folder);
// }

// function test_createFolderReturnsANewFolderEachCall(): void {
//     // call the function two times
//     const first = createFolder();
//     const second = createFolder();
//     // the two paths differ
//     assert.notEqual(first, second);
// }

// function test_createTimestampReturnsAnIsoTextInUniversalTime(): void {
//     // call the function
//     const timestamp = createTimestamp(1, 9, 5);
//     // the text has the ISO form that ends with Z
//     assert.match(timestamp, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
// }

// function test_createTimestampKeepsTheLocalDayHourAndMinute(): void {
//     // call the function
//     const moment = new Date(createTimestamp(15, 9, 5));
//     // the local fields are the same as the arguments
//     assert.equal(moment.getDate(), 15);
//     assert.equal(moment.getHours(), 9);
//     assert.equal(moment.getMinutes(), 5);
// }

// function test_createTimestampUsesJanuaryOfTheYearTwoThousandThirty(): void {
//     // call the function
//     const moment = new Date(createTimestamp(15, 9, 5));
//     // the local year is 2030 and the local month is January
//     assert.equal(moment.getFullYear(), 2030);
//     assert.equal(moment.getMonth(), 0);
// }

// function test_createTimestampKeepsTheLastMinuteOfTheLastDay(): void {
//     // call the function with the highest values
//     const moment = new Date(createTimestamp(31, 23, 59));
//     // the local fields are the same as the arguments
//     assert.equal(moment.getDate(), 31);
//     assert.equal(moment.getHours(), 23);
//     assert.equal(moment.getMinutes(), 59);
// }

// function test_createTimestampKeepsMidnightOfTheFirstDay(): void {
//     // call the function with the lowest values
//     const moment = new Date(createTimestamp(1, 0, 0));
//     // the local fields are the same as the arguments
//     assert.equal(moment.getDate(), 1);
//     assert.equal(moment.getHours(), 0);
//     assert.equal(moment.getMinutes(), 0);
// }

// function test_createTimestampMovesToTheNextDayWhenTheHourPassesTwentyThree(): void {
//     // call the function with hour 24 on day 1
//     const moment = new Date(createTimestamp(1, 24, 0));
//     // the local time is midnight of day 2
//     assert.equal(moment.getDate(), 2);
//     assert.equal(moment.getHours(), 0);
// }

// function test_createTimestampGivesALaterTextForALaterMinute(): void {
//     // call the function with two minutes
//     const earlier = createTimestamp(1, 9, 5);
//     const later = createTimestamp(1, 9, 6);
//     // the later minute sorts after the earlier minute
//     assert.ok(earlier < later);
// }

// test("getSessionId returns the fixed session id", test_getSessionIdReturnsTheFixedSessionId);
// test("getSessionId starts with eight hex characters", test_getSessionIdStartsWithEightHexCharacters);
// test("createFolder makes an existing folder", test_createFolderMakesAnExistingFolder);
// test("createFolder makes an empty folder", test_createFolderMakesAnEmptyFolder);
// test("createFolder returns a path with no symbolic link", test_createFolderReturnsAPathWithNoSymbolicLink);
// test("createFolder returns a new folder each call", test_createFolderReturnsANewFolderEachCall);
// test("createTimestamp returns an ISO text in universal time", test_createTimestampReturnsAnIsoTextInUniversalTime);
// test("createTimestamp keeps the local day, hour and minute", test_createTimestampKeepsTheLocalDayHourAndMinute);
// test("createTimestamp uses January of the year 2030", test_createTimestampUsesJanuaryOfTheYearTwoThousandThirty);
// test("createTimestamp keeps the last minute of the last day", test_createTimestampKeepsTheLastMinuteOfTheLastDay);
// test("createTimestamp keeps midnight of the first day", test_createTimestampKeepsMidnightOfTheFirstDay);
// test("createTimestamp moves to the next day when the hour passes 23", test_createTimestampMovesToTheNextDayWhenTheHourPassesTwentyThree);
// test("createTimestamp gives a later text for a later minute", test_createTimestampGivesALaterTextForALaterMinute);
