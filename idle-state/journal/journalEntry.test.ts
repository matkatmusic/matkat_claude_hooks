import { test } from "node:test";
import { assertAdditionsThrow, createFirstAddition } from "./journalAdditionTestHelpers.ts";
import type { EntryKind } from "./journalEntry.ts";

function test_assertUnknownKindThrows(): void {
    const addition = createFirstAddition();
    addition.session.items[0].kind = "other" as EntryKind;
    assertAdditionsThrow([addition], /kind/);
}

function test_assertWrongDateFormatThrows(): void {
    const addition = createFirstAddition();
    addition.date = "01/01/2030";
    assertAdditionsThrow([addition], /date/);
}

function test_assertWrongEntryTimeThrows(): void {
    const addition = createFirstAddition();
    addition.session.items[0].time = "9:05";
    assertAdditionsThrow([addition], /time/);
}

function test_assertWrongStartTimeThrows(): void {
    const addition = createFirstAddition();
    addition.session.startTime = "25:00";
    assertAdditionsThrow([addition], /startTime/);
}

function test_assertWrongSessionIdThrows(): void {
    const addition = createFirstAddition();
    addition.session.sessionId = "not an id";
    assertAdditionsThrow([addition], /sessionId/);
}

function test_assertSessionWithNoEntriesThrows(): void {
    const addition = createFirstAddition();
    addition.session.items = [];
    assertAdditionsThrow([addition], /items/);
}

function test_assertEmptyProofThrows(): void {
    const addition = createFirstAddition();
    addition.session.items[0].proof = "";
    assertAdditionsThrow([addition], /proof/);
}

function test_assertUnmarkedEntryWithAnEmptyProofThrows(): void {
    const addition = createFirstAddition();
    addition.session.items[0].proof = "";
    assertAdditionsThrow([addition], /proof/);
}

function test_assertMarkThatIsNotTextThrows(): void {
    const addition = createFirstAddition();
    (addition.session.items[0] as { notVerified: unknown }).notVerified = 5;
    assertAdditionsThrow([addition], /notVerified/);
}

test("an unmarked entry with an empty proof throws", test_assertUnmarkedEntryWithAnEmptyProofThrows);
test("a mark that is not text throws", test_assertMarkThatIsNotTextThrows);
test("an unknown kind throws", test_assertUnknownKindThrows);
test("a wrong date format throws", test_assertWrongDateFormatThrows);
test("a wrong entry time throws", test_assertWrongEntryTimeThrows);
test("a wrong start time throws", test_assertWrongStartTimeThrows);
test("a wrong session id throws", test_assertWrongSessionIdThrows);
test("a session with no entries throws", test_assertSessionWithNoEntriesThrows);
test("an empty proof throws", test_assertEmptyProofThrows);
