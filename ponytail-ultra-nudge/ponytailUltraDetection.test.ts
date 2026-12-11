#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isPonytailUltraInTranscript, isPonytailUltraSkillCall, isPonytailUltraTypedPrompt } from "./ponytailUltraDetection.ts";
import { buildSkillLine, buildTypedLine } from "./ponytailUltraNudgeTestLines.ts";

test("typed command ultra", () => {
    assert.equal(isPonytailUltraInTranscript(buildTypedLine("/ponytail:ponytail", "ultra")), true);
});

test("typed command full", () => {
    assert.equal(isPonytailUltraInTranscript(buildTypedLine("/ponytail:ponytail", "full")), false);
});

test("typed command with args that only contain the word ultra does not count", () => {
    assert.equal(isPonytailUltraInTranscript(buildTypedLine("/ponytail:ponytail", "not ultra")), false);
    assert.equal(isPonytailUltraInTranscript(buildTypedLine("/ponytail:ponytail", "ultrasonic")), false);
});

test("short typed command name counts", () => {
    assert.equal(isPonytailUltraInTranscript(buildTypedLine("/ponytail", "ultra")), true);
});

test("Skill tool call with ultra args counts", () => {
    assert.equal(isPonytailUltraInTranscript(buildSkillLine("ponytail:ponytail", "ultra")), true);
    assert.equal(isPonytailUltraInTranscript(buildSkillLine("ponytail", "ultra")), true);
});

test("Skill tool call with other args or other skill does not count", () => {
    assert.equal(isPonytailUltraInTranscript(buildSkillLine("ponytail:ponytail", "not ultra")), false);
    assert.equal(isPonytailUltraInTranscript(buildSkillLine("ponytail:ponytail", "full")), false);
    assert.equal(isPonytailUltraInTranscript(buildSkillLine("other:skill", "ultra")), false);
});

test("typed prompt forms", () => {
    assert.equal(isPonytailUltraTypedPrompt("/ponytail ultra"), true);
    assert.equal(isPonytailUltraTypedPrompt("/ponytail:ponytail ultra"), true);
    assert.equal(isPonytailUltraTypedPrompt("  /ponytail:ponytail   ULTRA  "), true);
    assert.equal(isPonytailUltraTypedPrompt("/ponytail not ultra"), false);
    assert.equal(isPonytailUltraTypedPrompt("/ponytail"), false);
    assert.equal(isPonytailUltraTypedPrompt("please use ultra"), false);
});

test("skill call helper", () => {
    assert.equal(isPonytailUltraSkillCall("Skill", { skill: "ponytail:ponytail", args: "ultra" }), true);
    assert.equal(isPonytailUltraSkillCall("Skill", { skill: "ponytail:ponytail" }), false);
    assert.equal(isPonytailUltraSkillCall("Bash", { skill: "ponytail:ponytail", args: "ultra" }), false);
});
