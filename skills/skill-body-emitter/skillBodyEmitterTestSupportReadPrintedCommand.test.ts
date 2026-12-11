import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readPrintedCommand } from "./skillBodyEmitterTestSupport.ts";

// function assertReadPrintedCommandReturnsTextUpToTheBacktick(): void {
//     // a line holds a command inside backticks
//     const body = "first line\nRun `bun x.ts a b` now.\nlast line";
//     // the command starts at the start text and ends before the backtick
//     assert.equal(readPrintedCommand(body, "bun x.ts"), "bun x.ts a b");
// }

// function assertReadPrintedCommandReturnsTheWholeRestOfALineWithoutBacktick(): void {
//     // a line holds the start text and no backtick
//     const body = "bun x.ts a b";
//     // the whole line comes back
//     assert.equal(readPrintedCommand(body, "bun x.ts"), "bun x.ts a b");
// }

// function assertReadPrintedCommandReturnsTheFirstMatchingLine(): void {
//     // two lines hold the start text
//     const body = "`cmd one`\n`cmd two`";
//     // the first line wins
//     assert.equal(readPrintedCommand(body, "cmd"), "cmd one");
// }

// function assertReadPrintedCommandThrowsWhenNoLineMatches(): void {
//     // no line holds the start text
//     function readMissingCommand(): string {
//         return readPrintedCommand("alpha\nbeta", "gamma");
//     }
//     // the read throws and names the start text
//     assert.throws(readMissingCommand, /no printed command starts with gamma/);
// }

// function assertReadPrintedCommandThrowsForAnEmptyBody(): void {
//     // the body is empty
//     function readFromEmptyBody(): string {
//         return readPrintedCommand("", "gamma");
//     }
//     // the read throws
//     assert.throws(readFromEmptyBody, /no printed command/);
// }

// function main(): void {
//     test("test_read_printed_command_returns_text_up_to_the_backtick", assertReadPrintedCommandReturnsTextUpToTheBacktick);
//     test("test_read_printed_command_returns_the_whole_rest_of_a_line_without_backtick", assertReadPrintedCommandReturnsTheWholeRestOfALineWithoutBacktick);
//     test("test_read_printed_command_returns_the_first_matching_line", assertReadPrintedCommandReturnsTheFirstMatchingLine);
//     test("test_read_printed_command_throws_when_no_line_matches", assertReadPrintedCommandThrowsWhenNoLineMatches);
//     test("test_read_printed_command_throws_for_an_empty_body", assertReadPrintedCommandThrowsForAnEmptyBody);
// }

// if (import.meta.main) {
//     main();
// }
