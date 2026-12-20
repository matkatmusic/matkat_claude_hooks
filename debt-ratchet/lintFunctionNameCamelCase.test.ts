import { test } from "node:test";
import { strict as assert } from "node:assert";
import { countFunctionNameMessages } from "./lintFunctionNameCamelCaseTestHelpers.ts";

test("test_a_name_with_an_underscore_after_the_verb_fails", () => {
    // give get_user_name
    // expect one name message
    assert.equal(countFunctionNameMessages("get_user_name"), 1);
});

test("test_a_prefixed_name_with_underscores_after_the_verb_fails", () => {
    // give tmux_get_pane_title
    // expect one name message
    assert.equal(countFunctionNameMessages("tmux_get_pane_title"), 1);
});

test("test_an_underscore_after_a_camel_case_word_fails", () => {
    // give getUser_name
    // expect one name message
    assert.equal(countFunctionNameMessages("getUser_name"), 1);
});

test("test_one_lowercase_prefix_before_a_camel_case_name_passes", () => {
    // give tmux_createNewPane
    // expect no name message
    assert.equal(countFunctionNameMessages("tmux_createNewPane"), 0);
});

test("test_a_camel_case_name_passes", () => {
    // give getUserName
    // expect no name message
    assert.equal(countFunctionNameMessages("getUserName"), 0);
});

test("test_a_verb_alone_passes", () => {
    // give get
    // expect no name message
    assert.equal(countFunctionNameMessages("get"), 0);
});

test("test_a_verb_with_a_digit_passes", () => {
    // give get2
    // expect no name message
    assert.equal(countFunctionNameMessages("get2"), 0);
});

test("test_a_verb_at_the_start_of_a_longer_lowercase_word_fails", () => {
    // give getter
    // expect one name message
    assert.equal(countFunctionNameMessages("getter"), 1);
});

test("test_settings_fails", () => {
    // give settings: set is a verb, tings is a lowercase rest
    // expect one name message
    assert.equal(countFunctionNameMessages("settings"), 1);
});

test("test_main_of_the_allowed_names_passes", () => {
    // give main
    // expect no name message
    assert.equal(countFunctionNameMessages("main"), 0);
});
