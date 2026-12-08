import assert from "node:assert/strict";
import { test } from "node:test";
import { computeAnnoyanceLevel, getAnnoyanceColors, resetColor } from "./statusAnnoyance.ts";

function assertNoUseIsLevelOneAndFullUseWithNoWaitIsLevelThree(): void {
    assert.equal(computeAnnoyanceLevel(0, 0), 1);
    assert.equal(computeAnnoyanceLevel(100, 0), 3);
}

function assertLongerWaitNeverLowersLevel(): void {
    assert.ok(computeAnnoyanceLevel(80, 150) >= computeAnnoyanceLevel(80, 0));
}

function assertResetColorMatchesLevel(): void {
    assert.equal(resetColor(0, 0), getAnnoyanceColors()[0]);
    assert.equal(resetColor(0, 100), getAnnoyanceColors()[2]);
}

test("computeAnnoyanceLevel: no use is level 1, full use with no wait is level 3", assertNoUseIsLevelOneAndFullUseWithNoWaitIsLevelThree);

test("computeAnnoyanceLevel: a longer wait never lowers the level", assertLongerWaitNeverLowersLevel);

test("resetColor: the color matches the level", assertResetColorMatchesLevel);
