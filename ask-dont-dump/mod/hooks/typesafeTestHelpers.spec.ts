// No test, because the function calls code the script could not trace: - setUpTypesafeStubs
// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from "bun:test";
import { buildAnswersText, buildChoiceEntry, buildNoulEntry, buildQuestionsText, buildQuietAnswersText, containsFailureLog, readFailureLog } from "./typesafeTestHelpers";

function assertBuildQuestionsTextRoundTripsThroughJson() {
    // Build the text from one question.
    const questionsText = buildQuestionsText({ alpha: { question: 1 } });
    // Check that parsing the text gives the same object back.
    expect(JSON.parse(questionsText)).toEqual({ alpha: { question: 1 } });
}
test("test_buildQuestionsText_round_trips_through_json", assertBuildQuestionsTextRoundTripsThroughJson);

function assertBuildQuestionsTextOfEmptyObjectIsEmptyJsonObject() {
    // Build the text from no questions.
    const questionsText = buildQuestionsText({});
    // Check that the text is an empty JSON object.
    expect(questionsText).toBe("{}");
}
test("test_buildQuestionsText_of_empty_object_is_empty_json_object", assertBuildQuestionsTextOfEmptyObjectIsEmptyJsonObject);

function assertBuildNoulEntryUsesNameInDidAndDo() {
    // Build an entry named beta.
    const entry = buildNoulEntry("beta");
    // Check that did and do hold the name.
    expect(entry.config.did).toBe("did beta");
    expect(entry.config.do).toBe("do beta");
}
test("test_buildNoulEntry_uses_name_in_did_and_do", assertBuildNoulEntryUsesNameInDidAndDo);

function assertBuildNoulEntryDefaultsToEnabledWithThreshold() {
    // Build an entry with no overrides.
    const entry = buildNoulEntry("beta");
    // Check the default enabled flag and threshold.
    expect(entry.config.enabled).toBe(true);
    expect(entry.config.activationThreshold).toBe(0.7);
    // Check the default question type.
    expect(entry.question.type).toBe("noul");
}
test("test_buildNoulEntry_defaults_to_enabled_with_threshold", assertBuildNoulEntryDefaultsToEnabledWithThreshold);

function assertBuildNoulEntryConfigOverrideReplacesDefault() {
    // Build an entry that overrides the threshold and adds a new key.
    const entry = buildNoulEntry("beta", { activationThreshold: 0.2, extra: "x" });
    // Check that the override replaced the default and the new key is present.
    expect(entry.config.activationThreshold).toBe(0.2);
    expect((entry.config as Record<string, unknown>).extra).toBe("x");
}
test("test_buildNoulEntry_config_override_replaces_default", assertBuildNoulEntryConfigOverrideReplacesDefault);

function assertBuildNoulEntryQuestionOverrideReplacesDefault() {
    // Build an entry that overrides the question type.
    const entry = buildNoulEntry("beta", {}, { type: "other" });
    // Check that the override replaced the default type.
    expect(entry.question.type).toBe("other");
}
test("test_buildNoulEntry_question_override_replaces_default", assertBuildNoulEntryQuestionOverrideReplacesDefault);

function assertBuildChoiceEntryStoresThresholdAndFlagChoices() {
    // Build a choice entry with a threshold and two flag choices.
    const entry = buildChoiceEntry("gamma", 0.4, ["a", "b"]);
    // Check that the config holds both values.
    expect(entry.config.activationThreshold).toBe(0.4);
    expect(entry.config.flagChoices).toEqual(["a", "b"]);
    // Check that the question type is choice.
    expect(entry.question.type).toBe("choice");
}
test("test_buildChoiceEntry_stores_threshold_and_flag_choices", assertBuildChoiceEntryStoresThresholdAndFlagChoices);

function assertBuildChoiceEntryWithNoFlagChoicesKeepsEmptyList() {
    // Build a choice entry with no flag choices.
    const entry = buildChoiceEntry("gamma", 0, []);
    // Check that the list stays empty and the zero threshold stays zero.
    expect(entry.config.flagChoices).toEqual([]);
    expect(entry.config.activationThreshold).toBe(0);
}
test("test_buildChoiceEntry_with_no_flag_choices_keeps_empty_list", assertBuildChoiceEntryWithNoFlagChoicesKeepsEmptyList);

function assertBuildAnswersTextWrapsAnswersWithModelAndUsage() {
    // Build the text from one answer.
    const answersText = buildAnswersText({ alpha: { type: "noul", noul: 0.5 } });
    // Check that the text holds the model, the answer, and empty usage.
    expect(JSON.parse(answersText)).toEqual({ model: "jev-latest", answers: { alpha: { type: "noul", noul: 0.5 } }, usage: {} });
}
test("test_buildAnswersText_wraps_answers_with_model_and_usage", assertBuildAnswersTextWrapsAnswersWithModelAndUsage);

function assertBuildQuietAnswersTextHoldsOneLowNoulAnswer() {
    // Build the quiet answers text.
    const answersText = buildQuietAnswersText();
    // Check that it holds one noul answer of 0.1 for alpha.
    expect(JSON.parse(answersText).answers).toEqual({ alpha: { type: "noul", noul: 0.1 } });
}
test("test_buildQuietAnswersText_holds_one_low_noul_answer", assertBuildQuietAnswersTextHoldsOneLowNoulAnswer);

function assertReadFailureLogReturnsTextOfLogWrite() {
    // Make two writes: one other file and one failure log.
    const fileWrites = [{ path: "/work/other.json", text: "other" }, { path: "/work/p/ask-dont-dump.log", text: "failure" }];
    // Check that the failure log text comes back.
    expect(readFailureLog(fileWrites)).toBe("failure");
}
test("test_readFailureLog_returns_text_of_log_write", assertReadFailureLogReturnsTextOfLogWrite);

function assertReadFailureLogReturnsFirstOfTwoLogWrites() {
    // Make two failure log writes.
    const fileWrites = [{ path: "/a/ask-dont-dump.log", text: "first" }, { path: "/b/ask-dont-dump.log", text: "second" }];
    // Check that the first one comes back.
    expect(readFailureLog(fileWrites)).toBe("first");
}
test("test_readFailureLog_returns_first_of_two_log_writes", assertReadFailureLogReturnsFirstOfTwoLogWrites);

function assertReadFailureLogThrowsWhenNoLogWasWritten() {
    // Make writes with no failure log.
    const fileWrites = [{ path: "/work/other.json", text: "other" }];
    function readWritesWithoutFailureLog() {
        readFailureLog(fileWrites);
    }
    // Check that reading throws.
    expect(readWritesWithoutFailureLog).toThrow();
}
test("test_readFailureLog_throws_when_no_log_was_written", assertReadFailureLogThrowsWhenNoLogWasWritten);

function assertReadFailureLogThrowsForEmptyWrites() {
    function readEmptyWrites() {
        readFailureLog([]);
    }
    // Check that reading an empty list throws.
    expect(readEmptyWrites).toThrow();
}
test("test_readFailureLog_throws_for_empty_writes", assertReadFailureLogThrowsForEmptyWrites);

function assertHasFailureLogIsTrueWhenLogWasWritten() {
    // Make a write of the failure log.
    const fileWrites = [{ path: "/work/p/ask-dont-dump.log", text: "failure" }];
    // Check that the answer is true.
    expect(containsFailureLog(fileWrites)).toBe(true);
}
test("test_hasFailureLog_is_true_when_log_was_written", assertHasFailureLogIsTrueWhenLogWasWritten);

function assertHasFailureLogIsFalseWhenOnlyOtherFilesWereWritten() {
    // Make a write of a file whose name only ends close to the log name.
    const fileWrites = [{ path: "/work/p/not-ask-dont-dump.log.bak", text: "x" }];
    // Check that the answer is false.
    expect(containsFailureLog(fileWrites)).toBe(false);
}
test("test_hasFailureLog_is_false_when_only_other_files_were_written", assertHasFailureLogIsFalseWhenOnlyOtherFilesWereWritten);

function assertHasFailureLogIsFalseForEmptyWrites() {
    // Check that an empty list gives false.
    expect(containsFailureLog([])).toBe(false);
}
test("test_hasFailureLog_is_false_for_empty_writes", assertHasFailureLogIsFalseForEmptyWrites);
