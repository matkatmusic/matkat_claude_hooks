import { test } from "node:test";
import { strict as assert } from "node:assert";
import { assertHasLines, assertLacksText, createFirstAddition, createMarkedAddition, createSecondDateAddition, createSecondSessionAddition, renderAdditions } from "./journalAdditionTestHelpers.ts";
import type { JournalEntry } from "./journalEntry.ts";

function test_addDrawsSubgraphWithEntryBoxAndNote(): void {
    const diagram = renderAdditions([createFirstAddition()]);
    assertHasLines(diagram, [
        '  subgraph B_2030_01_01_aaaaaaaa["09:00 chat a"]',
        '    %% ==props==: {"blockId":"B_2030_01_01_aaaaaaaa_1","note":"date: 2030-01-01<br/>proof: abc1234","alignment":"center","justification":"left"}',
        '    B_2030_01_01_aaaaaaaa_1["09:05 Did the first thing."]',
        "  end",
        "  Q_CHOICE_2030_01_01_aaaaaaaa_Y --> B_2030_01_01_aaaaaaaa_1",
    ]);
}

function test_addWritesUncertainKindInNote(): void {
    const addition = createFirstAddition();
    addition.session.items[0].kindUncertain = true;
    const diagram = renderAdditions([addition]);
    const hasNote = diagram.includes("proof: abc1234<br/>(kind uncertain)");
    assert.ok(hasNote);
}

function test_addSecondSessionAsksNextSession(): void {
    const diagram = renderAdditions([createFirstAddition(), createSecondSessionAddition()]);
    assertHasLines(diagram, [
        '  Q_2030_01_01_aaaaaaaa_NEXT{{"Go to next session?"}}',
        "  B_2030_01_01_aaaaaaaa_1 --> Q_2030_01_01_aaaaaaaa_NEXT",
        "  Q_CHOICE_2030_01_01_aaaaaaaa_NEXT_Y --> Q_2030_01_01_bbbbbbbb",
        "  Q_CHOICE_2030_01_01_aaaaaaaa_N --> Q_2030_01_01_bbbbbbbb",
    ]);
}

function test_addSecondDateAsksNextDay(): void {
    const diagram = renderAdditions([createFirstAddition(), createSecondDateAddition()]);
    assertHasLines(diagram, [
        '  Q_2030_01_01_NEXT_DAY{{"go to next day?"}}',
        '  Q_CHOICE_2030_01_01_NEXT_DAY_Y["Yes: 2030-01-02"]',
        "  B_2030_01_01_aaaaaaaa_1 --> Q_2030_01_01_NEXT_DAY",
        "  Q_CHOICE_2030_01_01_aaaaaaaa_N --> Q_2030_01_01_NEXT_DAY",
        "  Q_CHOICE_2030_01_01_NEXT_DAY_Y --> Q_2030_01_02",
        "  Q_CHOICE_2030_01_01_N --> Q_2030_01_02",
    ]);
}

function test_renderGivesLastSessionOfLastDateNoNextQuestion(): void {
    const diagram = renderAdditions([createFirstAddition()]);
    assertLacksText(diagram, "_NEXT");
    assertLacksText(diagram, "Q_CHOICE_2030_01_01_N -->");
    assertLacksText(diagram, "Q_CHOICE_2030_01_01_aaaaaaaa_N -->");
}

function test_assertMarkedEntryShowsTheReasonInItsNote(): void {
    const diagram = renderAdditions([createMarkedAddition()]);
    assert.ok(diagram.includes("proof: abc1234<br/>not verified: no commit with this hash"));
}

// the reason is enough: a marked entry with no proof shows no empty proof text
function test_assertMarkedEntryWithAnEmptyProofIsDrawn(): void {
    const addition = createMarkedAddition();
    addition.session.items[0].proof = "";
    const diagram = renderAdditions([addition]);
    assert.ok(diagram.includes("date: 2030-01-01<br/>not verified:"));
}

function test_assertMarkedEntryWithoutAProofKeyIsDrawn(): void {
    const addition = createMarkedAddition();
    delete (addition.session.items[0] as Partial<JournalEntry>).proof;
    const diagram = renderAdditions([addition]);
    assert.ok(diagram.includes("date: 2030-01-01<br/>not verified:"));
}

function test_assertMarkedEntryLabelStartsWithNotVerified(): void {
    const diagram = renderAdditions([createMarkedAddition()]);
    assertHasLines(diagram, ['    B_2030_01_01_aaaaaaaa_1["NOT VERIFIED 09:05 Did the first thing."]']);
}

function test_assertMarkedEntryKeepsItsKindColorAndGetsARedBorder(): void {
    const diagram = renderAdditions([createMarkedAddition()]);
    assertHasLines(diagram, [
        "    style B_2030_01_01_aaaaaaaa_1 stroke:#ff0000,stroke-width:6px",
        "  class B_2030_01_01_aaaaaaaa_1 work",
    ]);
}

function test_assertDiagramWithoutAMarkHasNoStyleLine(): void {
    assertLacksText(renderAdditions([createFirstAddition()]), "    style ");
}

test("a new session gets a subgraph with an entry box and a note", test_addDrawsSubgraphWithEntryBoxAndNote);
test("a marked entry shows the reason in its note", test_assertMarkedEntryShowsTheReasonInItsNote);
test("a marked entry with an empty proof is drawn", test_assertMarkedEntryWithAnEmptyProofIsDrawn);
test("a marked entry without a proof key is drawn", test_assertMarkedEntryWithoutAProofKeyIsDrawn);
test("a marked entry label starts with NOT VERIFIED", test_assertMarkedEntryLabelStartsWithNotVerified);
test("a marked entry keeps its kind color and gets a red border", test_assertMarkedEntryKeepsItsKindColorAndGetsARedBorder);
test("a diagram without a mark has no style line", test_assertDiagramWithoutAMarkHasNoStyleLine);
test("an uncertain kind shows in the note", test_addWritesUncertainKindInNote);
test("a session before the last asks for the next session", test_addSecondSessionAsksNextSession);
test("the last session of a date asks for the next day", test_addSecondDateAsksNextDay);
test("the last session of the last date has no next question", test_renderGivesLastSessionOfLastDateNoNextQuestion);
