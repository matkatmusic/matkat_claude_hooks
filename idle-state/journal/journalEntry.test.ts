import { test } from "node:test";
import { assertAdditionsThrow, createFirstAddition } from "./journalAdditionTestHelpers.ts";
import type { EntryKind } from "./journalEntry.ts";

test("an unmarked entry with an empty proof throws", () => {
    const addition = createFirstAddition();
    addition.session.items[0].proof = "";
    assertAdditionsThrow([addition], /proof/);
});

test("a mark that is not text throws", () => {
    const addition = createFirstAddition();
    (addition.session.items[0] as { notVerified: unknown }).notVerified = 5;
    assertAdditionsThrow([addition], /notVerified/);
});

test("an unknown kind throws", () => {
    const addition = createFirstAddition();
    addition.session.items[0].kind = "other" as EntryKind;
    assertAdditionsThrow([addition], /kind/);
});

test("a wrong date format throws", () => {
    const addition = createFirstAddition();
    addition.date = "01/01/2030";
    assertAdditionsThrow([addition], /date/);
});

test("a wrong entry time throws", () => {
    const addition = createFirstAddition();
    addition.session.items[0].time = "9:05";
    assertAdditionsThrow([addition], /time/);
});

test("a wrong start time throws", () => {
    const addition = createFirstAddition();
    addition.session.startTime = "25:00";
    assertAdditionsThrow([addition], /startTime/);
});

test("a wrong session id throws", () => {
    const addition = createFirstAddition();
    addition.session.sessionId = "not an id";
    assertAdditionsThrow([addition], /sessionId/);
});

test("a session with no entries throws", () => {
    const addition = createFirstAddition();
    addition.session.items = [];
    assertAdditionsThrow([addition], /items/);
});

test("an empty proof throws", () => {
    const addition = createFirstAddition();
    addition.session.items[0].proof = "";
    assertAdditionsThrow([addition], /proof/);
});
