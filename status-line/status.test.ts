#!/usr/bin/env bun
import { test_assertSelectColorBoundaries, test_assertFormatTokensBarAndCountdown, test_assertFormatOrDash, test_assertCountTurns, test_assertGetSessionTokens } from "./statusTopLines.test.ts";
import { test_assertAnnoyanceLevels, test_assertAnnoyanceNeverCalmsDown, test_assertComputeSecondsUntilReset, test_assertComputeDayOfWeek, test_assertDayColors, test_assertFormatWeeklyResetSuffix, test_assertComputeWeeklyBudget, test_assertSelectWeeklyUsageColor, test_assertSelectBudgetColor } from "./statusUsageLines.test.ts";

type StatusModule = typeof import("./status.ts");

function test_runColorAndAnnoyanceCases(status: StatusModule): void {
    test_assertSelectColorBoundaries(status);
    test_assertAnnoyanceLevels(status);
    test_assertAnnoyanceNeverCalmsDown(status);
}

function test_runWeekCases(status: StatusModule): void {
    test_assertComputeSecondsUntilReset(status);
    test_assertComputeDayOfWeek(status);
    test_assertDayColors(status);
    test_assertFormatWeeklyResetSuffix(status);
    test_assertComputeWeeklyBudget(status);
    test_assertSelectWeeklyUsageColor(status);
    test_assertSelectBudgetColor(status);
}

function test_runDataCases(status: StatusModule): void {
    test_assertFormatOrDash(status);
    test_assertCountTurns(status);
    test_assertGetSessionTokens(status);
}

async function main(): Promise<void> {
    const status = await import("./status.ts");
    test_runColorAndAnnoyanceCases(status);
    test_assertFormatTokensBarAndCountdown(status);
    test_runWeekCases(status);
    test_runDataCases(status);
    console.log("ok — status line cases passed");
}

if (import.meta.main) {
    main();
}
