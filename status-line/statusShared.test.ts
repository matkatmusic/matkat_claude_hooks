import assert from "node:assert/strict";
import { test } from "node:test";
import { getEffortAbbreviation, formatModelName, formatShortModelName } from "./statusShared.ts";

function test_assertShortModelNamesFromLiveDisplayNames(): void {
    assert.equal(formatShortModelName("Opus 5"), "opus5");
    assert.equal(formatShortModelName("Opus 5 (1M context)"), "opus5[1m]");
    assert.equal(formatShortModelName("Opus 4.7 (1M context)"), "opus4.7[1m]");
    assert.equal(formatShortModelName("Fable 5.1"), "fable5.1");
    assert.equal(formatShortModelName("Sonnet 5"), "sonnet5[1m]");
    assert.equal(formatShortModelName("Opus 5.5"), "opus5.5");
    assert.equal(formatShortModelName("Sonnet 5.5"), "sonnet5.5[1m]");
    assert.equal(formatShortModelName("Haiku 5.5"), "haiku5.5");
}

function test_assertShortModelNamesFromFormattedModelIds(): void {
    assert.equal(formatShortModelName(formatModelName("claude-fable-5-1")), "fable5.1");
    assert.equal(formatShortModelName(formatModelName("claude-opus-5-5")), "opus5.5");
    assert.equal(formatShortModelName(formatModelName("claude-sonnet-5-5")), "sonnet5.5[1m]");
    assert.equal(formatShortModelName(formatModelName("claude-haiku-5-5")), "haiku5.5");
}

function test_assertUnknownDisplayNameThrows(): void {
    assert.throws(formatShortModelName.bind(null, "Opus"), /Opus/);
    assert.throws(formatShortModelName.bind(null, undefined), /undefined/);
}

function test_assertFable52MapsToFable52(): void {
    assert.equal(formatModelName("claude-fable-5-2"), "Fable 5.2");
}

function test_assertFable52DisplayNamesMapToShortNames(): void {
    assert.equal(formatShortModelName("Fable 5.2"), "fable5.2");
    assert.equal(formatShortModelName("Fable 5.2 (1M context)"), "fable5.2[1m]");
}

function test_assertEffortAbbreviationsAndModelNames(): void {
    assert.deepEqual(getEffortAbbreviation(), { low: "L", medium: "M", high: "H", xhigh: "x", max: "max" });
    assert.equal(formatModelName("claude-opus-5"), "Opus 5");
    assert.equal(formatModelName("claude-haiku-4-5-20251001"), "Haiku 4.5");
    assert.equal(formatModelName("claude-sonnet-5[1m]"), "Sonnet 5 (1M context)");
    assert.equal(formatModelName("claude-opus-4-7[1m]"), "Opus 4.7 (1M context)");
    assert.equal(formatShortModelName(formatModelName("claude-opus-5")), "opus5");
}

function test_assertUnknownModelIdThrows(): void {
    assert.throws(formatModelName.bind(null, "claude-nope-9"), /claude-nope-9/);
    assert.throws(formatModelName.bind(null, "claude-nope-9[1m]"), /claude-nope-9\[1m\]/);
}

test("formatShortModelName: display names from the live status line", test_assertShortModelNamesFromLiveDisplayNames);

test("formatShortModelName: names built by formatModelName", test_assertShortModelNamesFromFormattedModelIds);

test("formatShortModelName: unknown display name throws", test_assertUnknownDisplayNameThrows);

test("formatModelName: claude-fable-5-2 maps to Fable 5.2", test_assertFable52MapsToFable52);

test("formatShortModelName: Fable 5.2 display names map to short names", test_assertFable52DisplayNamesMapToShortNames);

test("effort abbreviations and model names", test_assertEffortAbbreviationsAndModelNames);

test("formatModelName: unknown model ID throws", test_assertUnknownModelIdThrows);
