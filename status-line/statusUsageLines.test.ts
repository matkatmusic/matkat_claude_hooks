import { test } from "node:test";
import { test_assertAnnoyanceLevels, test_assertAnnoyanceNeverCalmsDown, test_assertComputeSecondsUntilReset, test_assertComputeDayOfWeek, test_assertDayColors, test_assertFormatWeeklyResetSuffix, test_assertComputeWeeklyBudget, test_assertSelectWeeklyUsageColor, test_assertSelectBudgetColor } from "./statusUsageLinesTestHelpers.ts";

test("statusUsageLines: annoyance levels", async () => {
    test_assertAnnoyanceLevels(await import("./status.ts"));
});

test("statusUsageLines: annoyance never calms down", async () => {
    test_assertAnnoyanceNeverCalmsDown(await import("./status.ts"));
});

test("statusUsageLines: seconds until reset", async () => {
    test_assertComputeSecondsUntilReset(await import("./status.ts"));
});

test("statusUsageLines: day of week", async () => {
    test_assertComputeDayOfWeek(await import("./status.ts"));
});

test("statusUsageLines: day colors", async () => {
    test_assertDayColors(await import("./status.ts"));
});

test("statusUsageLines: weekly reset suffix", async () => {
    test_assertFormatWeeklyResetSuffix(await import("./status.ts"));
});

test("statusUsageLines: weekly budget", async () => {
    test_assertComputeWeeklyBudget(await import("./status.ts"));
});

test("statusUsageLines: weekly usage color", async () => {
    test_assertSelectWeeklyUsageColor(await import("./status.ts"));
});

test("statusUsageLines: budget color", async () => {
    test_assertSelectBudgetColor(await import("./status.ts"));
});
