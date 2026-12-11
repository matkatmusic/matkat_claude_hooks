// test-helpers
import { strict as assert } from "node:assert";

export type StatusModule = typeof import("./status.ts");

function formatPlaceholder(): string {
    return "x";
}

function formatSawNumber(value: number): string {
    return `saw ${value}`;
}

export function test_assertSelectColorBoundaries(status: StatusModule): void {
    const { selectColor } = status;
    const GREEN = "\x1b[32m", YELLOW = "\x1b[33m", ORANGE = "\x1b[38;5;208m", RED = "\x1b[31m";
    // Boundaries land on the higher-alarm color
    assert.equal(selectColor(14, 15, 20, 25), GREEN);
    assert.equal(selectColor(15, 15, 20, 25), YELLOW);
    assert.equal(selectColor(20, 15, 20, 25), ORANGE);
    assert.equal(selectColor(25, 15, 20, 25), RED);
}

export function test_assertFormatTokensBarAndCountdown(status: StatusModule): void {
    const { formatBar, formatCountdown, formatTokens } = status;
    assert.equal(formatTokens(999), "999");
    assert.equal(formatTokens(75000), "75.0K");
    assert.equal(formatTokens(1234567), "1.2M");

    assert.equal(formatBar(0), "░░░░░░░░░░");
    assert.equal(formatBar(42), "████░░░░░░");
    assert.equal(formatBar(150), "██████████", "over 100% must not blow up");

    assert.equal(formatCountdown(5400), "01:30:00");
    assert.equal(formatCountdown(59), "00:00:59");
}

export function test_assertFormatOrDash(status: StatusModule): void {
    const { formatOrDash, getStatusColors } = status;
    const { DASH } = getStatusColors();
    assert.equal(formatOrDash(undefined, formatPlaceholder), DASH, "missing data shows a grey dash");
    assert.equal(formatOrDash(0, formatSawNumber), "saw 0", "zero is data, not a dash");
    assert.equal(formatOrDash(42, formatSawNumber), "saw 42");
}

export function test_assertCountTurns(status: StatusModule): void {
    const { countTurns } = status;
    assert.equal(countTurns([]), 0, "no sittings");
    assert.equal(countTurns([{ turns: 3 }, { turns: 4 }]), 7, "sums turns across sittings");
    assert.equal(countTurns([{}, { turns: 2 }]), 2, "missing turns counts as zero");
}

export function test_assertGetSessionTokens(status: StatusModule): void {
    const { getSessionTokens } = status;
    assert.equal(getSessionTokens([]), undefined, "no sittings, no session total");
    assert.deepEqual(getSessionTokens([{ tokensIn: 100, tokensOut: 10 }, { tokensIn: 250, tokensOut: 40 }]), { in: 250, out: 40 }, "only the latest sitting's resync counts");
    assert.deepEqual(getSessionTokens([{}]), { in: 0, out: 0 }, "a sitting with no token fields yet reads as zero, not missing");
}
