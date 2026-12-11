import { test } from "node:test";
import { strict as assert } from "node:assert";
import ts from "typescript";
import { getLineRange, isAloneOnItsLines } from "./testSourceNodes.ts";

test("test_only_a_newline_ends_a_line", () => {
    // Step: the parser also ends a line at the character 0x2028. The comment programs do not.
    const sourceText = `const mark = '${String.fromCharCode(0x2028)}';\nrun();\n`;
    const source = ts.createSourceFile("a.ts", sourceText, ts.ScriptTarget.Latest, true);
    assert.deepEqual(getLineRange(source.statements[1]), [2, 2]);
});

test("test_a_comment_after_the_node_keeps_it_alone", () => {
    // Step: the comment is turned off together with the line.
    const source = ts.createSourceFile("a.ts", "  run(); // note\n", ts.ScriptTarget.Latest, true);
    assert.equal(isAloneOnItsLines(source.statements[0], source), true);
});

test("test_code_after_the_node_means_it_is_not_alone", () => {
    // Step: the second statement is lost when the line is turned off.
    const source = ts.createSourceFile("a.ts", "run(); stop();", ts.ScriptTarget.Latest, true);
    assert.equal(isAloneOnItsLines(source.statements[0], source), false);
    assert.equal(isAloneOnItsLines(source.statements[1], source), false);
});
