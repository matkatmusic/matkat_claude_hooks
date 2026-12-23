import { test } from "node:test";
import { strict as assert } from "node:assert";
import { parseSingleChatArguments, buildSingleChatName, buildSingleChatEnvironmentFlags, RUN_VALUE_NAMES } from "./singleChat.ts";
import { parseArgumentsWithoutName, parseArgumentsWithUnknownFlag, parseArgumentsWithNegativeHelperCount, parseArgumentsWithTextHelperCount } from "./singleChatTestHelpers.ts";

test("test_parseSingleChatArguments_returns_the_given_name", () => {
    // Scenario: the arguments hold a name.  Step 1: parse the arguments with a name.
    const parsedArguments = parseSingleChatArguments(["--name", "bed"], "fable");
    // Step 2: check that the name is the given name.
    assert.equal(parsedArguments.name, "bed");
});

test("test_parseSingleChatArguments_uses_the_default_model_without_a_model_flag", () => {
    // Scenario: the arguments hold no model.  Step 1: parse the arguments with a name and no model.
    const parsedArguments = parseSingleChatArguments(["--name", "bed"], "fable");
    // Step 2: check that the model is the default model.
    assert.equal(parsedArguments.model, "fable");
});

test("test_parseSingleChatArguments_uses_the_given_model", () => {
    // Scenario: the arguments hold a model.  Step 1: parse the arguments with a name and a model.
    const parsedArguments = parseSingleChatArguments(["--name", "bed", "--model", "haiku"], "fable");
    // Step 2: check that the model is the given model.
    assert.equal(parsedArguments.model, "haiku");
});

test("test_parseSingleChatArguments_throws_without_a_name", () => {
    // Scenario: the arguments are empty.  Step: parse them. Check that it throws the name error.
    assert.throws(parseArgumentsWithoutName, /claude-tmux needs --name/);
});

test("test_parseSingleChatArguments_throws_for_an_unknown_flag", () => {
    // Scenario: an unknown flag is in the arguments.  Step: parse them. Check that it throws.
    assert.throws(parseArgumentsWithUnknownFlag);
});

test("test_parseSingleChatArguments_defaults_to_two_helpers", () => {
    // Scenario: the arguments hold no helper count.  Step 1: parse the arguments with a name and no --numHelpers.
    const parsedArguments = parseSingleChatArguments(["--name", "bed"], "fable");
    // Step 2: check that the helper count is 2.
    assert.equal(parsedArguments.helperCount, 2);
});

test("test_parseSingleChatArguments_uses_the_given_helper_count", () => {
    // Scenario: the arguments hold --numHelpers 3.  Step 1: parse the arguments.
    const parsedArguments = parseSingleChatArguments(["--name", "bed", "--numHelpers", "3"], "fable");
    // Step 2: check that the helper count is the number 3.
    assert.equal(parsedArguments.helperCount, 3);
});

test("test_parseSingleChatArguments_accepts_zero_helpers", () => {
    // Scenario: the arguments hold --numHelpers 0.  Step 1: parse the arguments.
    const parsedArguments = parseSingleChatArguments(["--name", "bed", "--numHelpers", "0"], "fable");
    // Step 2: check that the helper count is 0.
    assert.equal(parsedArguments.helperCount, 0);
});

test("test_parseSingleChatArguments_throws_for_a_negative_helper_count", () => {
    // Scenario: the arguments hold --numHelpers -1.  Step: parse them. Check that it throws.
    assert.throws(parseArgumentsWithNegativeHelperCount);
});

test("test_parseSingleChatArguments_throws_for_a_helper_count_that_is_not_a_number", () => {
    // Scenario: the arguments hold --numHelpers abc.  Step: parse them. Check that it throws the helper count error.
    assert.throws(parseArgumentsWithTextHelperCount, /--numHelpers needs a whole number/);
});

test("test_buildSingleChatName_joins_the_name_and_the_number", () => {
    // Scenario: a session name and a chat number.  Step: build the name. Check the space join.
    assert.equal(buildSingleChatName("bed", 2), "bed 2");
});

// A test run inside a debt run chat holds the run values.
for (const runValueName of RUN_VALUE_NAMES)
    delete process.env[runValueName];

test("test_buildSingleChatEnvironmentFlags_returns_four_pairs", () => {
    // Scenario: four values and an empty swap percent.  Step: build the flags. Check four -e pairs.
    assert.deepEqual(buildSingleChatEnvironmentFlags("bed", 2, "haiku", "/w", ""), ["-e", "CLAUDE_TMUX_NAME=bed", "-e", "CLAUDE_TMUX_CHAT_NUMBER=2", "-e", "CLAUDE_TMUX_MODEL=haiku", "-e", "CLAUDE_TMUX_WORK_DIRECTORY=/w"]);
});

test("test_buildSingleChatEnvironmentFlags_adds_the_swap_percent_when_given", () => {
    // Scenario: four values and the swap percent "5".  Step: build the flags. Check the swap pair comes last.
    assert.deepEqual(buildSingleChatEnvironmentFlags("bed", 2, "haiku", "/w", "5"), ["-e", "CLAUDE_TMUX_NAME=bed", "-e", "CLAUDE_TMUX_CHAT_NUMBER=2", "-e", "CLAUDE_TMUX_MODEL=haiku", "-e", "CLAUDE_TMUX_WORK_DIRECTORY=/w", "-e", "CLAUDE_TMUX_SWAP_PERCENT=5"]);
});
