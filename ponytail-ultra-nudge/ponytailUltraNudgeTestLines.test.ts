import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildSkillLine, buildTypedLine } from "./ponytailUltraNudgeTestLines.ts";

// function assertTypedLineIsTypeUser() {
//     // Build a typed line.
//     const parsedLine = JSON.parse(buildTypedLine("/ponytail:ponytail", "ultra"));
//     // The line has the type user.
//     assert.equal(parsedLine.type, "user");
//     assert.equal(parsedLine.message.role, "user");
// }

// function assertTypedLineContentHoldsCommandName() {
//     // Build a typed line with a command name.
//     const parsedLine = JSON.parse(buildTypedLine("/ponytail:ponytail", "ultra"));
//     // The content holds the command name in a command-name tag.
//     assert.ok(parsedLine.message.content.includes("<command-name>/ponytail:ponytail</command-name>"));
// }

// function assertTypedLineContentHoldsArgs() {
//     // Build a typed line with arguments.
//     const parsedLine = JSON.parse(buildTypedLine("/ponytail:ponytail", "ultra"));
//     // The content holds the arguments in a command-args tag.
//     assert.ok(parsedLine.message.content.includes("<command-args>ultra</command-args>"));
// }

// function assertTypedLineKeepsEmptyArgs() {
//     // Build a typed line with empty arguments.
//     const parsedLine = JSON.parse(buildTypedLine("/ponytail", ""));
//     // The command-args tag is empty.
//     assert.ok(parsedLine.message.content.includes("<command-args></command-args>"));
// }

// function assertTypedLineIsOneLine() {
//     // Build a typed line whose arguments hold a line break.
//     const line = buildTypedLine("/ponytail", "ultra\nfull");
//     // The result holds no raw line break, so it is one transcript line.
//     assert.equal(line.includes("\n"), false);
// }

// function assertSkillLineIsAssistantToolUse() {
//     // Build a skill line.
//     const parsedLine = JSON.parse(buildSkillLine("ponytail:ponytail", "ultra"));
//     // The line is an assistant message with one tool_use block named Skill.
//     assert.equal(parsedLine.type, "assistant");
//     assert.equal(parsedLine.message.content.length, 1);
//     assert.equal(parsedLine.message.content[0].type, "tool_use");
//     assert.equal(parsedLine.message.content[0].name, "Skill");
// }

// function assertSkillLineInputHoldsSkillAndArgs() {
//     // Build a skill line.
//     const parsedLine = JSON.parse(buildSkillLine("ponytail:ponytail", "ultra"));
//     // The tool input holds the skill name and the arguments.
//     assert.deepEqual(parsedLine.message.content[0].input, { skill: "ponytail:ponytail", args: "ultra" });
// }

// function assertSkillLineKeepsEmptyArgs() {
//     // Build a skill line with empty arguments.
//     const parsedLine = JSON.parse(buildSkillLine("ponytail", ""));
//     // The input keeps the empty arguments.
//     assert.deepEqual(parsedLine.message.content[0].input, { skill: "ponytail", args: "" });
// }

// test("typedLine is type user", assertTypedLineIsTypeUser);
// test("typedLine content holds command name", assertTypedLineContentHoldsCommandName);
// test("typedLine content holds args", assertTypedLineContentHoldsArgs);
// test("typedLine keeps empty args", assertTypedLineKeepsEmptyArgs);
// test("typedLine is one line", assertTypedLineIsOneLine);
// test("skillLine is assistant tool use", assertSkillLineIsAssistantToolUse);
// test("skillLine input holds skill and args", assertSkillLineInputHoldsSkillAndArgs);
// test("skillLine keeps empty args", assertSkillLineKeepsEmptyArgs);
