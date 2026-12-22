import { test } from "node:test";
import { strict as assert } from "node:assert";
import { parseDiagram, parseDiagramLoosely } from "./parseDiagram.ts";
import { buildDiagramText, type TestBlock } from "./walkDiagramTestHelpers.ts";

function buildTextWithEnabled(enabled: unknown): string {
    const blocks: TestBlock[] = [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "B_DIS", className: "Command", label: "Dis", note: "run: bun lines.ts<br/>limit: 5", enabled },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done" },
    ];
    return buildDiagramText(blocks, [["B_START", "B_DIS"], ["B_DIS", "B_EXIT_COMPLETE"]]);
}

function buildTextWithRoute(routeWhenDisabled: unknown): string {
    const blocks: TestBlock[] = [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "Q_CHECK", className: "Decision", label: "Check?", note: "check: a is empty", enabled: false, routeWhenDisabled },
    ];
    return buildDiagramText(blocks, []);
}

test("test_parse_reads_enabled_false_as_a_disabled_block", () => {
    const diagram = parseDiagram(buildTextWithEnabled(false));
    assert.equal(diagram.blocks.B_DIS.enabled, false);
});

test("test_parse_reads_enabled_true_as_an_enabled_block", () => {
    const diagram = parseDiagram(buildTextWithEnabled(true));
    assert.equal(diagram.blocks.B_DIS.enabled, true);
});

test("test_parse_reads_a_block_with_no_enabled_key_as_enabled", () => {
    const diagram = parseDiagram(buildTextWithEnabled(undefined));
    assert.equal(diagram.blocks.B_DIS.enabled, true);
    assert.equal(diagram.blocks.B_START.enabled, true);
});

test("test_parse_throws_for_enabled_text", () => {
    assert.throws(() => parseDiagram(buildTextWithEnabled("false")), /B_DIS.*enabled/);
});

test("test_parse_throws_for_enabled_number", () => {
    assert.throws(() => parseDiagram(buildTextWithEnabled(0)), /B_DIS.*enabled/);
});

test("test_parse_throws_for_enabled_null", () => {
    assert.throws(() => parseDiagram(buildTextWithEnabled(null)), /B_DIS.*enabled/);
});

test("test_parse_ignores_the_old_disabled_key", () => {
    const text = buildTextWithEnabled(undefined).replace('"blockId":"B_DIS"', '"blockId":"B_DIS","disabled":true');
    assert.equal(parseDiagram(text).blocks.B_DIS.enabled, true);
});

test("test_parse_reads_the_route_when_disabled_text_of_a_block", () => {
    const diagram = parseDiagram(buildTextWithRoute("Q_Y"));
    assert.equal(diagram.blocks.Q_CHECK.routeWhenDisabled, "Q_Y");
    assert.equal(diagram.blocks.B_START.routeWhenDisabled, undefined);
});

test("test_parse_throws_for_a_route_when_disabled_that_is_not_a_text", () => {
    assert.throws(() => parseDiagram(buildTextWithRoute(5)), /Q_CHECK.*routeWhenDisabled/);
});

test("test_loose_parse_keeps_a_route_when_disabled_that_is_not_a_text_for_the_verifier", () => {
    assert.equal(parseDiagramLoosely(buildTextWithRoute(5)).blocks.Q_CHECK.routeWhenDisabled, 5);
});

test("test_loose_parse_reads_enabled_false_and_throws_for_enabled_text", () => {
    assert.equal(parseDiagramLoosely(buildTextWithEnabled(false)).blocks.B_DIS.enabled, false);
    assert.throws(() => parseDiagramLoosely(buildTextWithEnabled("false")), /B_DIS.*enabled/);
});
