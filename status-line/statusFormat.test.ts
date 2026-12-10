import assert from "node:assert/strict";
import { test } from "node:test";
import { computeDayOfWeek, computeSecondsUntilReset } from "./statusFormat.ts";

// weak test (4): same inputs and results as the formatTokens asserts in status-line/status.test.ts

// weak test (4): same inputs and results as the formatBar and formatCountdown asserts in status-line/status.test.ts

function assertSecondsUntilResetAndDayOfWeekHandleMissingAndNumericInput(): void {
    assert.equal(computeSecondsUntilReset(undefined, 100), 0);
    assert.equal(computeSecondsUntilReset(160, 100), 60);
    assert.equal(computeDayOfWeek(0), 7);
    assert.equal(computeDayOfWeek(6.5 * 86400), 1);
}

test("computeSecondsUntilReset and computeDayOfWeek: handle missing and numeric input", assertSecondsUntilResetAndDayOfWeekHandleMissingAndNumericInput);
