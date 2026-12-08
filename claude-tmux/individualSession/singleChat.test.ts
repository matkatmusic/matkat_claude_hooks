import { test } from "node:test";
import { strict as assert } from "node:assert";
import { parseSingleChatArguments, buildSingleChatName, buildSingleChatEnvironmentFlags } from "./singleChat.ts";

function parseArgumentsWithoutName(): void {
    parseSingleChatArguments([], "fable");
}

function parseArgumentsWithUnknownFlag(): void {
    parseSingleChatArguments(["--name", "bed", "--job", "x"], "fable");
}

function parseArgumentsWithNegativeHelperCount(): void {
    parseSingleChatArguments(["--name", "bed", "--numHelpers", "-1"], "fable");
}

function parseArgumentsWithTextHelperCount(): void {
    parseSingleChatArguments(["--name", "bed", "--numHelpers", "abc"], "fable");
}

function test_parseSingleChatArguments_returns_the_given_name(): void {
    // Scenario: the arguments hold a name.  Step 1: parse the arguments with a name.
    const parsedArguments = parseSingleChatArguments(["--name", "bed"], "fable");
    // Step 2: check that the name is the given name.
    assert.equal(parsedArguments.name, "bed");
}

function test_parseSingleChatArguments_uses_the_default_model_without_a_model_flag(): void {
    // Scenario: the arguments hold no model.  Step 1: parse the arguments with a name and no model.
    const parsedArguments = parseSingleChatArguments(["--name", "bed"], "fable");
    // Step 2: check that the model is the default model.
    assert.equal(parsedArguments.model, "fable");
}

function test_parseSingleChatArguments_uses_the_given_model(): void {
    // Scenario: the arguments hold a model.  Step 1: parse the arguments with a name and a model.
    const parsedArguments = parseSingleChatArguments(["--name", "bed", "--model", "haiku"], "fable");
    // Step 2: check that the model is the given model.
    assert.equal(parsedArguments.model, "haiku");
}

function test_parseSingleChatArguments_throws_without_a_name(): void {
    // Scenario: the arguments are empty.  Step: parse them. Check that it throws the name error.
    assert.throws(parseArgumentsWithoutName, /claude-tmux needs --name/);
}

function test_parseSingleChatArguments_throws_for_an_unknown_flag(): void {
    // Scenario: an unknown flag is in the arguments.  Step: parse them. Check that it throws.
    assert.throws(parseArgumentsWithUnknownFlag);
}

function test_parseSingleChatArguments_defaults_to_two_helpers(): void {
    // Scenario: the arguments hold no helper count.  Step 1: parse the arguments with a name and no --numHelpers.
    const parsedArguments = parseSingleChatArguments(["--name", "bed"], "fable");
    // Step 2: check that the helper count is 2.
    assert.equal(parsedArguments.helperCount, 2);
}

function test_parseSingleChatArguments_uses_the_given_helper_count(): void {
    // Scenario: the arguments hold --numHelpers 3.  Step 1: parse the arguments.
    const parsedArguments = parseSingleChatArguments(["--name", "bed", "--numHelpers", "3"], "fable");
    // Step 2: check that the helper count is the number 3.
    assert.equal(parsedArguments.helperCount, 3);
}

function test_parseSingleChatArguments_accepts_zero_helpers(): void {
    // Scenario: the arguments hold --numHelpers 0.  Step 1: parse the arguments.
    const parsedArguments = parseSingleChatArguments(["--name", "bed", "--numHelpers", "0"], "fable");
    // Step 2: check that the helper count is 0.
    assert.equal(parsedArguments.helperCount, 0);
}

function test_parseSingleChatArguments_throws_for_a_negative_helper_count(): void {
    // Scenario: the arguments hold --numHelpers -1.  Step: parse them. Check that it throws.
    assert.throws(parseArgumentsWithNegativeHelperCount);
}

function test_parseSingleChatArguments_throws_for_a_helper_count_that_is_not_a_number(): void {
    // Scenario: the arguments hold --numHelpers abc.  Step: parse them. Check that it throws the helper count error.
    assert.throws(parseArgumentsWithTextHelperCount, /--numHelpers needs a whole number/);
}

function test_buildSingleChatName_joins_the_name_and_the_number(): void {
    // Scenario: a session name and a chat number.  Step: build the name. Check the space join.
    assert.equal(buildSingleChatName("bed", 2), "bed 2");
}

function test_buildSingleChatEnvironmentFlags_returns_four_pairs(): void {
    // Scenario: four values and an empty swap percent.  Step: build the flags. Check four -e pairs.
    assert.deepEqual(buildSingleChatEnvironmentFlags("bed", 2, "haiku", "/w", ""), ["-e", "CLAUDE_TMUX_NAME=bed", "-e", "CLAUDE_TMUX_CHAT_NUMBER=2", "-e", "CLAUDE_TMUX_MODEL=haiku", "-e", "CLAUDE_TMUX_WORK_DIRECTORY=/w"]);
}

function test_buildSingleChatEnvironmentFlags_adds_the_swap_percent_when_given(): void {
    // Scenario: four values and the swap percent "5".  Step: build the flags. Check the swap pair comes last.
    assert.deepEqual(buildSingleChatEnvironmentFlags("bed", 2, "haiku", "/w", "5"), ["-e", "CLAUDE_TMUX_NAME=bed", "-e", "CLAUDE_TMUX_CHAT_NUMBER=2", "-e", "CLAUDE_TMUX_MODEL=haiku", "-e", "CLAUDE_TMUX_WORK_DIRECTORY=/w", "-e", "CLAUDE_TMUX_SWAP_PERCENT=5"]);
}

test("test_parseSingleChatArguments_returns_the_given_name", test_parseSingleChatArguments_returns_the_given_name);
test("test_parseSingleChatArguments_uses_the_default_model_without_a_model_flag", test_parseSingleChatArguments_uses_the_default_model_without_a_model_flag);
test("test_parseSingleChatArguments_uses_the_given_model", test_parseSingleChatArguments_uses_the_given_model);
test("test_parseSingleChatArguments_throws_without_a_name", test_parseSingleChatArguments_throws_without_a_name);
test("test_parseSingleChatArguments_throws_for_an_unknown_flag", test_parseSingleChatArguments_throws_for_an_unknown_flag);
test("test_parseSingleChatArguments_defaults_to_two_helpers", test_parseSingleChatArguments_defaults_to_two_helpers);
test("test_parseSingleChatArguments_uses_the_given_helper_count", test_parseSingleChatArguments_uses_the_given_helper_count);
test("test_parseSingleChatArguments_accepts_zero_helpers", test_parseSingleChatArguments_accepts_zero_helpers);
test("test_parseSingleChatArguments_throws_for_a_negative_helper_count", test_parseSingleChatArguments_throws_for_a_negative_helper_count);
test("test_parseSingleChatArguments_throws_for_a_helper_count_that_is_not_a_number", test_parseSingleChatArguments_throws_for_a_helper_count_that_is_not_a_number);
test("test_buildSingleChatName_joins_the_name_and_the_number", test_buildSingleChatName_joins_the_name_and_the_number);
test("test_buildSingleChatEnvironmentFlags_returns_four_pairs", test_buildSingleChatEnvironmentFlags_returns_four_pairs);
test("test_buildSingleChatEnvironmentFlags_adds_the_swap_percent_when_given", test_buildSingleChatEnvironmentFlags_adds_the_swap_percent_when_given);
