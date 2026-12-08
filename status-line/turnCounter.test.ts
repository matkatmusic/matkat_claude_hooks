// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { Sitting } from "../shared/sessionState.ts";
import { applyEvent } from "./turnCounter.ts";

function getSampleEvents(): string[] {
    return [
        "SessionStart",
        "Stop",
        "Stop",
        "StopFailure",
        "SessionEnd",
        "SessionStart",
        "Stop",
    ];
}

function computeSittingsAfterEvents(): Sitting[] {
    const events = getSampleEvents();
    let sittings: Sitting[] = [];
    let clock = 1000;
    for (const event of events)
        sittings = applyEvent(sittings, event, clock++);
    return sittings;
}

function test_assertResumeAppendsSecondSitting(): void {
    const sittings = computeSittingsAfterEvents();
    assert.equal(sittings.length, 2);
}

function test_assertFailedTurnsCount(): void {
    const sittings = computeSittingsAfterEvents();
    assert.equal(sittings[0].turns, 3);
}

function test_assertSessionEndStampsClosedSitting(): void {
    const sittings = computeSittingsAfterEvents();
    assert.equal(sittings[0].end, 1004);
}

function test_assertLiveSittingHasNoEnd(): void {
    const sittings = computeSittingsAfterEvents();
    assert.equal(sittings[1].end, "");
}

function test_assertStatusLineSumsTurnsAcrossSittings(): void {
    const sittings = computeSittingsAfterEvents();
    let total = 0;
    for (const sitting of sittings)
        total += sitting.turns;
    assert.equal(total, 4);
}

function test_assertStopWithNoSittingIsIgnored(): void {
    assert.deepEqual(applyEvent([], "Stop", 1), []);
}

function test_assertOtherEventsChangeNothing(): void {
    const sittings = computeSittingsAfterEvents();
    assert.deepEqual(applyEvent(sittings, "PreToolUse", 1), sittings);
}

function test_assertResyncStampsTokensOntoCurrentSitting(): void {
    let withTokens = applyEvent([], "SessionStart", 1);
    withTokens = applyEvent(withTokens, "Stop", 2, { in: 100, out: 20 });
    assert.deepEqual(withTokens[0], { start: 1, turns: 1, end: "", tokensIn: 100, tokensOut: 20 });
    withTokens = applyEvent(withTokens, "Stop", 3, { in: 150, out: 35 });
    assert.equal(withTokens[0].tokensIn, 150, "resync overwrites, doesn't add");
    withTokens = applyEvent(withTokens, "Stop", 4);
    assert.equal(withTokens[0].tokensIn, 150, "no tokens passed leaves the prior totals in place");
}

test("resume appends a second sitting", test_assertResumeAppendsSecondSitting);

test("failed turns count too", test_assertFailedTurnsCount);

test("SessionEnd stamps the sitting it closes", test_assertSessionEndStampsClosedSitting);

test("the live sitting has no end yet", test_assertLiveSittingHasNoEnd);

test("status line sums turns across sittings", test_assertStatusLineSumsTurnsAcrossSittings);

test("a Stop with no sitting is ignored", test_assertStopWithNoSittingIsIgnored);

test("other events change nothing", test_assertOtherEventsChangeNothing);

test("a resync stamps its tokens onto the current sitting, overwriting the prior total", test_assertResyncStampsTokensOntoCurrentSitting);
