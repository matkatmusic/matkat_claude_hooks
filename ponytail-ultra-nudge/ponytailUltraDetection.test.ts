#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isPonytailUltraInTranscript, isPonytailUltraSkillCall, isPonytailUltraTypedPrompt } from "./ponytailUltraDetection.ts";
import { skillLine, typedLine } from "./ponytailUltraNudgeTestLines.ts";

function test_typed_command_ultra(): void {
    assert.equal(isPonytailUltraInTranscript(typedLine("/ponytail:ponytail", "ultra")), true);
}

function test_typed_command_full(): void {
    assert.equal(isPonytailUltraInTranscript(typedLine("/ponytail:ponytail", "full")), false);
}

function test_typed_command_with_args_that_only_contain_the_word_ultra_does_not_count(): void {
    assert.equal(isPonytailUltraInTranscript(typedLine("/ponytail:ponytail", "not ultra")), false);
    assert.equal(isPonytailUltraInTranscript(typedLine("/ponytail:ponytail", "ultrasonic")), false);
}

function test_short_typed_command_name_counts(): void {
    assert.equal(isPonytailUltraInTranscript(typedLine("/ponytail", "ultra")), true);
}

function test_skill_tool_call_with_ultra_args_counts(): void {
    assert.equal(isPonytailUltraInTranscript(skillLine("ponytail:ponytail", "ultra")), true);
    assert.equal(isPonytailUltraInTranscript(skillLine("ponytail", "ultra")), true);
}

function test_skill_tool_call_with_other_args_or_other_skill_does_not_count(): void {
    assert.equal(isPonytailUltraInTranscript(skillLine("ponytail:ponytail", "not ultra")), false);
    assert.equal(isPonytailUltraInTranscript(skillLine("ponytail:ponytail", "full")), false);
    assert.equal(isPonytailUltraInTranscript(skillLine("other:skill", "ultra")), false);
}

function test_typed_prompt_forms(): void {
    assert.equal(isPonytailUltraTypedPrompt("/ponytail ultra"), true);
    assert.equal(isPonytailUltraTypedPrompt("/ponytail:ponytail ultra"), true);
    assert.equal(isPonytailUltraTypedPrompt("  /ponytail:ponytail   ULTRA  "), true);
    assert.equal(isPonytailUltraTypedPrompt("/ponytail not ultra"), false);
    assert.equal(isPonytailUltraTypedPrompt("/ponytail"), false);
    assert.equal(isPonytailUltraTypedPrompt("please use ultra"), false);
}

function test_skill_call_helper(): void {
    assert.equal(isPonytailUltraSkillCall("Skill", { skill: "ponytail:ponytail", args: "ultra" }), true);
    assert.equal(isPonytailUltraSkillCall("Skill", { skill: "ponytail:ponytail" }), false);
    assert.equal(isPonytailUltraSkillCall("Bash", { skill: "ponytail:ponytail", args: "ultra" }), false);
}

function main(): void {
    test("typed command ultra", test_typed_command_ultra);
    test("typed command full", test_typed_command_full);
    test("typed command with args that only contain the word ultra does not count", test_typed_command_with_args_that_only_contain_the_word_ultra_does_not_count);
    test("short typed command name counts", test_short_typed_command_name_counts);
    test("Skill tool call with ultra args counts", test_skill_tool_call_with_ultra_args_counts);
    test("Skill tool call with other args or other skill does not count", test_skill_tool_call_with_other_args_or_other_skill_does_not_count);
    test("typed prompt forms", test_typed_prompt_forms);
    test("skill call helper", test_skill_call_helper);
}

if (import.meta.main) {
    main();
}
