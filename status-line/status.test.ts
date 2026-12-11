#!/usr/bin/env bun
import { test } from "node:test";
import { test_assertSelectColorBoundaries, test_assertFormatTokensBarAndCountdown, test_assertFormatOrDash, test_assertCountTurns, test_assertGetSessionTokens } from "./statusTopLinesTestHelpers.ts";
import { test_assertAnnoyanceLevels, test_assertAnnoyanceNeverCalmsDown, test_assertComputeSecondsUntilReset, test_assertComputeDayOfWeek, test_assertDayColors, test_assertFormatWeeklyResetSuffix, test_assertComputeWeeklyBudget, test_assertSelectWeeklyUsageColor, test_assertSelectBudgetColor } from "./statusUsageLinesTestHelpers.ts";

test("status: selectColor boundaries", async () => {
    test_assertSelectColorBoundaries(await import("./status.ts"));
});

test("status: annoyance levels", async () => {
    test_assertAnnoyanceLevels(await import("./status.ts"));
});

test("status: annoyance never calms down", async () => {
    test_assertAnnoyanceNeverCalmsDown(await import("./status.ts"));
});

test("status: tokens bar and countdown format", async () => {
    test_assertFormatTokensBarAndCountdown(await import("./status.ts"));
});

test("status: seconds until reset", async () => {
    test_assertComputeSecondsUntilReset(await import("./status.ts"));
});

test("status: day of week", async () => {
    test_assertComputeDayOfWeek(await import("./status.ts"));
});

test("status: day colors", async () => {
    test_assertDayColors(await import("./status.ts"));
});

test("status: weekly reset suffix", async () => {
    test_assertFormatWeeklyResetSuffix(await import("./status.ts"));
});

test("status: weekly budget", async () => {
    test_assertComputeWeeklyBudget(await import("./status.ts"));
});

test("status: weekly usage color", async () => {
    test_assertSelectWeeklyUsageColor(await import("./status.ts"));
});

test("status: budget color", async () => {
    test_assertSelectBudgetColor(await import("./status.ts"));
});

test("status: formatOrDash", async () => {
    test_assertFormatOrDash(await import("./status.ts"));
});

test("status: countTurns", async () => {
    test_assertCountTurns(await import("./status.ts"));
});

test("status: getSessionTokens", async () => {
    test_assertGetSessionTokens(await import("./status.ts"));
});
