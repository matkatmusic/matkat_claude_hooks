import assert from "node:assert/strict";
import { test } from "node:test";
import { getEffortAbbreviation, formatModelName, formatShortModelName } from "./statusShared.ts";

test("formatShortModelName: display names from the live status line", () => {
    assert.equal(formatShortModelName("Opus 5"), "opus5");
    assert.equal(formatShortModelName("Opus 5 (1M context)"), "opus5[1m]");
    assert.equal(formatShortModelName("Opus 4.7 (1M context)"), "opus4.7[1m]");
    assert.equal(formatShortModelName("Fable 5.1"), "fable5.1");
    assert.equal(formatShortModelName("Sonnet 5"), "sonnet5[1m]");
    assert.equal(formatShortModelName("Opus 5.5"), "opus5.5");
    assert.equal(formatShortModelName("Sonnet 5.5"), "sonnet5.5[1m]");
    assert.equal(formatShortModelName("Haiku 5.5"), "haiku5.5");
});

test("formatShortModelName: names built by formatModelName", () => {
    assert.equal(formatShortModelName(formatModelName("claude-fable-5-1")), "fable5.1");
    assert.equal(formatShortModelName(formatModelName("claude-opus-5-5")), "opus5.5");
    assert.equal(formatShortModelName(formatModelName("claude-sonnet-5-5")), "sonnet5.5[1m]");
    assert.equal(formatShortModelName(formatModelName("claude-haiku-5-5")), "haiku5.5");
});

test("formatShortModelName: Opus 5.6 and Sonnet 5.6 model IDs map to short names", () => {
    assert.equal(formatShortModelName(formatModelName("claude-opus-5-6")), "opus5.6");
    assert.equal(formatShortModelName(formatModelName("claude-opus-5-6[1m]")), "opus5.6[1m]");
    assert.equal(formatShortModelName(formatModelName("claude-sonnet-5-6")), "sonnet5.6[1m]");
    assert.equal(formatShortModelName(formatModelName("claude-sonnet-5-6[1m]")), "sonnet5.6[1m]");
});

test("formatShortModelName: unknown display name throws", () => {
    assert.throws(formatShortModelName.bind(null, "Opus"), /Opus/);
    assert.throws(formatShortModelName.bind(null, undefined), /undefined/);
});

test("formatModelName: claude-fable-5-2 maps to Fable 5.2", () => {
    assert.equal(formatModelName("claude-fable-5-2"), "Fable 5.2");
});

test("formatShortModelName: Fable 5.2 display names map to short names", () => {
    assert.equal(formatShortModelName("Fable 5.2"), "fable5.2");
    assert.equal(formatShortModelName("Fable 5.2 (1M context)"), "fable5.2[1m]");
});

test("effort abbreviations and model names", () => {
    assert.deepEqual(getEffortAbbreviation(), { low: "L", medium: "M", high: "H", xhigh: "x", max: "max" });
    assert.equal(formatModelName("claude-opus-5"), "Opus 5");
    assert.equal(formatModelName("claude-haiku-4-5-20251001"), "Haiku 4.5");
    assert.equal(formatModelName("claude-sonnet-5[1m]"), "Sonnet 5 (1M context)");
    assert.equal(formatModelName("claude-opus-4-7[1m]"), "Opus 4.7 (1M context)");
    assert.equal(formatShortModelName(formatModelName("claude-opus-5")), "opus5");
});

test("formatModelName: unknown model ID throws", () => {
    assert.throws(formatModelName.bind(null, "claude-nope-9"), /claude-nope-9/);
    assert.throws(formatModelName.bind(null, "claude-nope-9[1m]"), /claude-nope-9\[1m\]/);
});
