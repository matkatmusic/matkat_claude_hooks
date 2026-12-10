import { test } from "node:test";
import { assertHasLines, createAddition, createEntry, createFirstAddition, createSecondDateAddition, createSecondSessionAddition, renderAdditions } from "./journalAdditionTestHelpers.ts";

function test_addDrawsDateQuestionWithSessionTitles(): void {
    const diagram = renderAdditions([createFirstAddition()]);
    assertHasLines(diagram, [
        '  Q_2030_01_01{{"2030-01-01: View?"}}',
        '  Q_CHOICE_2030_01_01_Y["Yes: 1 session<br/>#quot;chat a#quot;"]',
        '  Q_CHOICE_2030_01_01_N["No"]',
    ]);
}

function test_addDrawsSessionQuestion(): void {
    const diagram = renderAdditions([createFirstAddition()]);
    assertHasLines(diagram, [
        '  Q_2030_01_01_aaaaaaaa{{"09:00 #quot;chat a#quot;: View?"}}',
        '  Q_CHOICE_2030_01_01_aaaaaaaa_Y["Yes: 1 entry"]',
        '  Q_CHOICE_2030_01_01_aaaaaaaa_N["No"]',
    ]);
}

function test_addSecondSessionAddsTitleToDateYesBox(): void {
    const diagram = renderAdditions([createFirstAddition(), createSecondSessionAddition()]);
    assertHasLines(diagram, ['  Q_CHOICE_2030_01_01_Y["Yes: 2 sessions<br/>#quot;chat a#quot;<br/>#quot;chat b#quot;"]']);
}

function test_renderGivesEachBoxItsClass(): void {
    const diagram = renderAdditions([createFirstAddition()]);
    assertHasLines(diagram, [
        "  class Q_2030_01_01 dateDark",
        "  class Q_CHOICE_2030_01_01_Y dateLight",
        "  class Q_2030_01_01_aaaaaaaa sessionDark",
        "  class Q_CHOICE_2030_01_01_aaaaaaaa_Y sessionLight",
        "  class Q_CHOICE_2030_01_01_N,Q_CHOICE_2030_01_01_aaaaaaaa_N No-path",
        "  class B_2030_01_01_aaaaaaaa_1 work",
    ]);
}

function test_renderGivesNextQuestionsTheirClasses(): void {
    const diagram = renderAdditions([createFirstAddition(), createSecondSessionAddition(), createSecondDateAddition()]);
    assertHasLines(diagram, [
        "  class Q_2030_01_01_aaaaaaaa_NEXT nextSession",
        "  class Q_2030_01_01_NEXT_DAY nextDay",
        "  class Q_CHOICE_2030_01_01_aaaaaaaa_NEXT_Y Yes-path",
    ]);
}

function test_renderEncodesMarksAndLineBreaks(): void {
    const entry = createEntry("09:05", "Said \"no\" to `x` in <a>\nfile.");
    const addition = createAddition("2030-01-01", "aaaaaaaa-1111", "09:00", entry);
    const diagram = renderAdditions([addition]);
    assertHasLines(diagram, ['    B_2030_01_01_aaaaaaaa_1["09:05 Said #quot;no#quot; to #96;x#96; in #lt;a#gt; file."]']);
}

test("a new date gets a date question with session titles", test_addDrawsDateQuestionWithSessionTitles);
test("a new session gets a session question", test_addDrawsSessionQuestion);
test("a second session adds its title to the date Yes box", test_addSecondSessionAddsTitleToDateYesBox);
test("each box gets its class", test_renderGivesEachBoxItsClass);
test("next questions get their classes", test_renderGivesNextQuestionsTheirClasses);
test("labels encode marks and line breaks", test_renderEncodesMarksAndLineBreaks);
