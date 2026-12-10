// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from "bun:test";
import { validateBacktickedKeys } from "./typesafeSpellcheck";

function assertValidateBacktickedKeysAcceptsListedUsedAndWrittenKey() {
    // Write a question that names `agentReply` in backticks.
    const question = { instructions: "Check `agentReply` now." };
    // List agentReply as a used input.
    const expectedInputs = [{ name: "agentReply", used: true }];
    function validateQuestionKeys() {
        validateBacktickedKeys("alpha", expectedInputs, question);
    }
    // Check that the function does not throw.
    expect(validateQuestionKeys).not.toThrow();
}
test("test_validateBacktickedKeys_accepts_listed_used_and_written_key", assertValidateBacktickedKeysAcceptsListedUsedAndWrittenKey);

function assertValidateBacktickedKeysThrowsWhenExpectedInputsIsNotAnArray() {
    // Give the function an object where the list of inputs belongs.
    const question = { instructions: "Check it." };
    function validateQuestionKeys() {
        validateBacktickedKeys("alpha", { name: "agentReply", used: true }, question);
    }
    // Check that the function throws.
    expect(validateQuestionKeys).toThrow();
}
test("test_validateBacktickedKeys_throws_when_expected_inputs_is_not_an_array", assertValidateBacktickedKeysThrowsWhenExpectedInputsIsNotAnArray);

function assertValidateBacktickedKeysThrowsWhenAnInputHasNoStringName() {
    // List one input whose name is a number.
    const question = { instructions: "Check it." };
    function validateQuestionKeys() {
        validateBacktickedKeys("alpha", [{ name: 5, used: false }], question);
    }
    // Check that the function throws.
    expect(validateQuestionKeys).toThrow();
}
test("test_validateBacktickedKeys_throws_when_an_input_has_no_string_name", assertValidateBacktickedKeysThrowsWhenAnInputHasNoStringName);

function assertValidateBacktickedKeysThrowsWhenUsedIsNotABoolean() {
    // List one input whose used flag is a string.
    const question = { instructions: "Check it." };
    function validateQuestionKeys() {
        validateBacktickedKeys("alpha", [{ name: "agentReply", used: "yes" }], question);
    }
    // Check that the function throws.
    expect(validateQuestionKeys).toThrow();
}
test("test_validateBacktickedKeys_throws_when_used_is_not_a_boolean", assertValidateBacktickedKeysThrowsWhenUsedIsNotABoolean);

function assertValidateBacktickedKeysThrowsForAnUnknownInputRoot() {
    // List an input whose root is neither a state key nor an instructions field.
    const question = { instructions: "Check it." };
    function validateQuestionKeys() {
        validateBacktickedKeys("alpha", [{ name: "mystery", used: false }], question);
    }
    // Check that the function throws.
    expect(validateQuestionKeys).toThrow();
}
test("test_validateBacktickedKeys_throws_for_an_unknown_input_root", assertValidateBacktickedKeysThrowsForAnUnknownInputRoot);

function assertValidateBacktickedKeysAcceptsAnInstructionsFieldRoot() {
    // Write a question whose instructions object has a field named focus.
    const question = { instructions: { focus: "Look at `focus.item` closely." } };
    // List focus.item as a used input.
    const expectedInputs = [{ name: "focus.item", used: true }];
    function validateQuestionKeys() {
        validateBacktickedKeys("alpha", expectedInputs, question);
    }
    // Check that the function does not throw.
    expect(validateQuestionKeys).not.toThrow();
}
test("test_validateBacktickedKeys_accepts_an_instructions_field_root", assertValidateBacktickedKeysAcceptsAnInstructionsFieldRoot);

function assertValidateBacktickedKeysThrowsForABacktickedKeyThatIsNotListed() {
    // Write a question that names `openTasks` in backticks.
    const question = { instructions: "Check `openTasks` now." };
    // List only agentReply.
    const expectedInputs = [{ name: "agentReply", used: false }];
    function validateQuestionKeys() {
        validateBacktickedKeys("alpha", expectedInputs, question);
    }
    // Check that the function throws.
    expect(validateQuestionKeys).toThrow();
}
test("test_validateBacktickedKeys_throws_for_a_backticked_key_that_is_not_listed", assertValidateBacktickedKeysThrowsForABacktickedKeyThatIsNotListed);

function assertValidateBacktickedKeysThrowsForAUsedInputNeverWrittenInBackticks() {
    // Write a question with no backticks.
    const question = { instructions: "Check it." };
    // List agentReply as a used input.
    const expectedInputs = [{ name: "agentReply", used: true }];
    function validateQuestionKeys() {
        validateBacktickedKeys("alpha", expectedInputs, question);
    }
    // Check that the function throws.
    expect(validateQuestionKeys).toThrow();
}
test("test_validateBacktickedKeys_throws_for_a_used_input_never_written_in_backticks", assertValidateBacktickedKeysThrowsForAUsedInputNeverWrittenInBackticks);

function assertValidateBacktickedKeysAcceptsAnUnusedInputNeverWritten() {
    // Write a question with no backticks.
    const question = { instructions: "Check it." };
    // List agentReply as an input that is not used.
    const expectedInputs = [{ name: "agentReply", used: false }];
    function validateQuestionKeys() {
        validateBacktickedKeys("alpha", expectedInputs, question);
    }
    // Check that the function does not throw.
    expect(validateQuestionKeys).not.toThrow();
}
test("test_validateBacktickedKeys_accepts_an_unused_input_never_written", assertValidateBacktickedKeysAcceptsAnUnusedInputNeverWritten);

function assertValidateBacktickedKeysReadsBacktickedKeysFromCriteria() {
    // Write a question that names `userPrompt` in backticks inside its criteria only.
    const question = { instructions: "Check it.", criteria: ["Match `userPrompt` here."] };
    // List userPrompt as a used input.
    const expectedInputs = [{ name: "userPrompt", used: true }];
    function validateQuestionKeys() {
        validateBacktickedKeys("alpha", expectedInputs, question);
    }
    // Check that the function does not throw.
    expect(validateQuestionKeys).not.toThrow();
}
test("test_validateBacktickedKeys_reads_backticked_keys_from_criteria", assertValidateBacktickedKeysReadsBacktickedKeysFromCriteria);
