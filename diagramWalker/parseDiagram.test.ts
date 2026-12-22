import { test } from "node:test";
import { strict as assert } from "node:assert";
import { BlockClass, isBlockOfClass, parseDiagram, parseDiagramLoosely, parseNameList } from "./parseDiagram.ts";
import { buildAgentDiagramText, buildAskDiagramText, buildDiagramText } from "./walkDiagramTestHelpers.ts";

test("test_parse_diagram_reads_class_label_notes_and_arrows_of_each_block", () => {
    const diagram = parseDiagram(buildAgentDiagramText("do: Fix {repoFolder}"));
    assert.equal(diagram.enterId, "B_START");
    assert.equal(diagram.blocks.B_WORK.className, "Agent-task");
    assert.equal(diagram.blocks.B_WORK.label, "Work");
    assert.equal(diagram.blocks.B_WORK.notes.do, "Fix {repoFolder}");
    assert.deepEqual(diagram.blocks.B_START.nextIds, ["B_WORK"]);
    assert.deepEqual(diagram.blocks.B_EXIT_COMPLETE.nextIds, []);
});

test("test_parse_diagram_joins_a_line_with_no_keyword_to_the_line_before_it", () => {
    const diagram = parseDiagram(buildAgentDiagramText("do: First line<br/>Second line<br/>saves: x"));
    assert.equal(diagram.blocks.B_WORK.notes.do, "First line\nSecond line");
    assert.equal(diagram.blocks.B_WORK.notes.saves, "x");
});

test("test_parse_diagram_gives_a_choice_block_its_label_and_no_notes", () => {
    const diagram = parseDiagram(buildAskDiagramText());
    assert.equal(diagram.blocks.Q_Y.label, "Yes");
    assert.deepEqual(diagram.blocks.Q_Y.notes, {});
    assert.deepEqual(diagram.blocks.Q_ASK.nextIds, ["Q_Y", "Q_N"]);
});

test("test_parse_diagram_ignores_the_footer_lines_of_the_editor", () => {
    const footer = '%%%%====\n%% DO NOT MODIFY\n%% {"fileFormatVersion":3}\n%% ==badge==: {"id":1}\n';
    const diagram = parseDiagram(buildAgentDiagramText("do: Fix") + footer);
    assert.deepEqual(Object.keys(diagram.blocks), ["B_START", "B_WORK", "B_CHECK", "B_EXIT_COMPLETE"]);
});

test("test_parse_diagram_throws_for_a_note_line_with_no_keyword_before_it", () => {
    function parseNoteWithNoKeyword(): void {
        parseDiagram(buildAgentDiagramText("Fix it"));
    }
    assert.throws(parseNoteWithNoKeyword, /no keyword/);
});

test("test_parse_diagram_throws_for_a_diagram_without_one_enter_block", () => {
    const text = buildDiagramText([{ id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: x" }], []);
    function parseTextWithNoEnter(): void {
        parseDiagram(text);
    }
    assert.throws(parseTextWithNoEnter, /exactly one Enter block/);
});

test("test_loose_parse_keeps_both_classes_of_a_block_with_two_classes", () => {
    const text = buildDiagramText([{ id: "B_START", className: "Enter", label: "Start" }], []) + "  class B_START Command\n";
    assert.deepEqual(parseDiagramLoosely(text).blocks.B_START.classNames, ["Enter", "Command"]);
});

test("test_parse_diagram_reads_a_class_line_with_no_space_at_the_start", () => {
    const text = '  B_START["Start"]\nclass B_START Enter\n';
    assert.equal(parseDiagram(text).blocks.B_START.className, "Enter");
});

test("test_loose_parse_reads_a_class_line_with_no_space_at_the_start", () => {
    const text = '  B_START["Start"]\nclass B_START Enter\n';
    assert.deepEqual(parseDiagramLoosely(text).blocks.B_START.classNames, ["Enter"]);
});

test("test_loose_parse_keeps_the_name_of_a_class_that_is_not_in_the_table", () => {
    const text = buildDiagramText([{ id: "B_START", className: "Magic", label: "Start" }], []);
    assert.deepEqual(parseDiagramLoosely(text).blocks.B_START.classNames, ["Magic"]);
});

test("test_loose_parse_gives_no_class_names_to_a_block_with_no_class_line", () => {
    const text = '  B_START["Start"]\n';
    assert.deepEqual(parseDiagramLoosely(text).blocks.B_START.classNames, []);
});

test("test_loose_parse_keeps_a_note_line_with_no_keyword_as_a_stray_line", () => {
    const text = buildDiagramText([{ id: "B_WORK", className: "Agent-task", label: "Work", note: "Fix it<br/>do: Work" }], []);
    assert.deepEqual(parseDiagramLoosely(text).blocks.B_WORK.strayLines, ["Fix it"]);
});

test("test_loose_parse_lists_an_arrow_end_that_has_no_label_line", () => {
    const text = buildDiagramText([{ id: "B_START", className: "Enter", label: "Start" }], [["B_START", "B_GHOST"]]);
    assert.deepEqual(parseDiagramLoosely(text).unlabeledIds, ["B_GHOST"]);
});

test("test_parse_diagram_reads_the_keywords_of_the_full_grammar", () => {
    const note = "run: bun a.ts<br/>limit: 5<br/>forgets: x, y";
    const text = buildDiagramText([{ id: "B_START", className: "Enter", label: "Start" }, { id: "B_RUN", className: "Command", label: "Run", note }], [["B_START", "B_RUN"]]);
    const notes = parseDiagram(text).blocks.B_RUN.notes;
    assert.deepEqual([notes.limit, notes.forgets], ["5", "x, y"]);
});

test("test_is_block_of_class_is_false_for_a_block_that_does_not_exist", () => {
    assert.equal(isBlockOfClass(undefined, BlockClass.Enter), false);
});

test("test_is_block_of_class_is_true_for_a_block_with_that_class", () => {
    const text = buildDiagramText([{ id: "B_START", className: "Enter", label: "Start" }], []);
    assert.equal(isBlockOfClass(parseDiagramLoosely(text).blocks.B_START, BlockClass.Enter), true);
});

test("test_parse_name_list_splits_on_commas_and_trims", () => {
    assert.deepEqual(parseNameList("repoFolder,  debtList , x"), ["repoFolder", "debtList", "x"]);
});

test("test_parse_name_list_gives_an_empty_list_for_an_empty_text", () => {
    assert.deepEqual(parseNameList(""), []);
});

test("test_parse_diagram_throws_for_a_block_with_an_unknown_class", () => {
    const text = buildDiagramText([{ id: "B_START", className: "Magic", label: "Start" }], []);
    function parseTextWithUnknownClass(): void {
        parseDiagram(text);
    }
    assert.throws(parseTextWithUnknownClass, /unknown class Magic/);
});
