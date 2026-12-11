// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { applyEvent } from "./turnCounter.ts";
import { computeSittingsAfterEvents } from "./turnCounterTestHelpers.ts";

test("resume appends a second sitting", () => {
    const sittings = computeSittingsAfterEvents();
    assert.equal(sittings.length, 2);
});

test("failed turns count too", () => {
    const sittings = computeSittingsAfterEvents();
    assert.equal(sittings[0].turns, 3);
});

test("SessionEnd stamps the sitting it closes", () => {
    const sittings = computeSittingsAfterEvents();
    assert.equal(sittings[0].end, 1004);
});

test("the live sitting has no end yet", () => {
    const sittings = computeSittingsAfterEvents();
    assert.equal(sittings[1].end, "");
});

test("status line sums turns across sittings", () => {
    const sittings = computeSittingsAfterEvents();
    let total = 0;
    for (const sitting of sittings)
        total += sitting.turns;
    assert.equal(total, 4);
});

test("a Stop with no sitting is ignored", () => {
    assert.deepEqual(applyEvent([], "Stop", 1), []);
});

test("other events change nothing", () => {
    const sittings = computeSittingsAfterEvents();
    assert.deepEqual(applyEvent(sittings, "PreToolUse", 1), sittings);
});

test("a resync stamps its tokens onto the current sitting, overwriting the prior total", () => {
    let withTokens = applyEvent([], "SessionStart", 1);
    withTokens = applyEvent(withTokens, "Stop", 2, { in: 100, out: 20 });
    assert.deepEqual(withTokens[0], { start: 1, turns: 1, end: "", tokensIn: 100, tokensOut: 20 });
    withTokens = applyEvent(withTokens, "Stop", 3, { in: 150, out: 35 });
    assert.equal(withTokens[0].tokensIn, 150, "resync overwrites, doesn't add");
    withTokens = applyEvent(withTokens, "Stop", 4);
    assert.equal(withTokens[0].tokensIn, 150, "no tokens passed leaves the prior totals in place");
});
