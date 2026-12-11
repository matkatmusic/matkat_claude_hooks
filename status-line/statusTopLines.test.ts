import { test } from "node:test";
import { test_assertSelectColorBoundaries, test_assertFormatTokensBarAndCountdown, test_assertFormatOrDash, test_assertCountTurns, test_assertGetSessionTokens } from "./statusTopLinesTestHelpers.ts";

test("statusTopLines: selectColor boundaries", async () => {
    test_assertSelectColorBoundaries(await import("./status.ts"));
});

test("statusTopLines: tokens bar and countdown format", async () => {
    test_assertFormatTokensBarAndCountdown(await import("./status.ts"));
});

test("statusTopLines: formatOrDash", async () => {
    test_assertFormatOrDash(await import("./status.ts"));
});

test("statusTopLines: countTurns", async () => {
    test_assertCountTurns(await import("./status.ts"));
});

test("statusTopLines: getSessionTokens", async () => {
    test_assertGetSessionTokens(await import("./status.ts"));
});
