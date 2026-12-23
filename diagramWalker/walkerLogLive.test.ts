import { test } from "node:test";
import { assertFailedLogWriteStopsTheCommand, assertKilledCommandKeepsItsPartialLine, assertLinesAreLive, assertPartialLineIsLoggedBeforeTheEnd, assertSplitCharacterStaysWhole } from "./walkerLogLiveTestHelpers.ts";

test("test_a_running_command_logs_each_line_when_it_prints_it", () => {
    assertLinesAreLive();
});

test("test_a_line_with_no_break_is_logged_while_the_command_runs", () => {
    assertPartialLineIsLoggedBeforeTheEnd();
});

test("test_a_command_killed_at_its_limit_keeps_its_partial_line_in_the_log", { timeout: 20000 }, () => {
    assertKilledCommandKeepsItsPartialLine();
});

test("test_a_character_split_between_two_writes_is_logged_whole", () => {
    assertSplitCharacterStaysWhole();
});

test("test_a_log_write_that_fails_during_a_command_stops_the_command", { timeout: 20000 }, () => {
    assertFailedLogWriteStopsTheCommand();
});
