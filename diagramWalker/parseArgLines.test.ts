import { test } from "node:test";
import { strict as assert } from "node:assert";
import { parseNoteLines } from "./parseDiagram.ts";

test("test_many_arg_lines_are_held_in_the_order_of_the_lines", () => {
    const { notes } = parseNoteLines("run: bun lines.ts<br/>arg: --test<br/>arg: two words");
    assert.equal(notes.arg, "--test\ntwo words");
});

test("test_arg_off_lines_are_held_apart_from_arg_lines", () => {
    const { notes } = parseNoteLines("run: bun lines.ts<br/>arg: one<br/>arg-off: two<br/>arg: three");
    assert.deepEqual([notes.arg, notes["arg-off"]], ["one\nthree", "two"]);
});

test("test_an_arg_line_keeps_a_leading_dash_and_the_spaces_inside", () => {
    const { notes } = parseNoteLines("arg: --test  a   b");
    assert.equal(notes.arg, "--test  a   b");
});

test("test_only_one_space_after_the_colon_is_trimmed_from_an_arg_line", () => {
    const { notes } = parseNoteLines("arg:  two");
    assert.equal(notes.arg, " two");
});

test("test_the_end_of_an_arg_line_is_trimmed", () => {
    const { notes } = parseNoteLines("arg: two  ");
    assert.equal(notes.arg, "two");
});

test("test_an_arg_line_with_no_text_is_held_as_an_empty_line", () => {
    const { notes } = parseNoteLines("arg: one<br/>arg:");
    assert.equal(notes.arg, "one\n");
});

test("test_a_line_with_no_keyword_after_an_arg_line_is_a_stray_line", () => {
    const { notes, strayLines } = parseNoteLines("arg: one<br/>two");
    assert.deepEqual([notes.arg, strayLines], ["one", ["two"]]);
});

test("test_a_line_with_no_keyword_after_an_arg_off_line_is_a_stray_line", () => {
    const { strayLines } = parseNoteLines("arg-off: one<br/>two");
    assert.deepEqual(strayLines, ["two"]);
});

test("test_a_line_with_no_keyword_after_a_run_line_still_continues_the_run_line", () => {
    const { notes } = parseNoteLines("run: bun lines.ts<br/>one");
    assert.equal(notes.run, "bun lines.ts\none");
});
