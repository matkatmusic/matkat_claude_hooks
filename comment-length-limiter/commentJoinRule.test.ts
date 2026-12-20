// The join rule: only wrapped prose joins. Labels, empty lines, list items, sentence ends, code and indented notes stay.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { applyReflowToSource } from "./reflowSource.ts";
import { assertBodiesJoinIntoOneLine, assertBodiesStayOnTheirOwnLines, CommentLanguage, listCommentLanguages, listJoinedBodies } from "./commentJoinRuleTestHelpers.ts";

test("test_no_join_after_a_line_that_starts_a_label", () => {
    // Scenario: a line that starts with a label word and a colon is not joined to the line below it.
    // the first line starts with "Scenario:" and the second line is plain text.
    // both lines stay on their own lines, in both languages.
    assertBodiesStayOnTheirOwnLines(["Scenario: the total is added", "and the sum is shown"]);
});

test("test_a_line_that_starts_a_label_is_not_joined_to_the_line_above_it", () => {
    // Scenario: a line that starts with a label starts a new line of its own.
    // the first line is plain text and the second line starts with "Why:".
    // both lines stay on their own lines, in both languages.
    assertBodiesStayOnTheirOwnLines(["the plan is short", "Why: it is easy to read"]);
});

test("test_commented_out_indexed_calls_are_not_joined_to_the_line_below_them", () => {
    // Scenario: a commented-out call on an indexed name is code, so it is not joined to the prose line below it.
    // the source has an indexed call that ends with a semicolon and a plain line.
    // the text stays as it is.
    const indexedCalls = ['hooks["prompt.submit"]?.(undefined, { text: "hello" });', "registeredHandlers['process.run']!({}, { argv: ['tmux'] });"];
    for (const indexedCall of indexedCalls) {
        const source = [`// ${indexedCall}`, "// the text is recorded"].join("\n");
        assert.equal(applyReflowToSource(source, "sample.ts").text, source, indexedCall);
    }
});

test("test_no_join_after_a_label_only_line", () => {
    // Scenario: a line that is only a label is not joined to the line below it.
    // the first line is "Steps:" and the second line is plain text.
    // both lines stay on their own lines, in both languages.
    assertBodiesStayOnTheirOwnLines(["Steps:", "make a temporary folder"]);
});

test("test_no_join_after_a_line_that_ends_with_a_colon", () => {
    // Scenario: a line that ends with a colon is not joined to the line below it, also when it starts with a lowercase word.
    // the first line ends with a colon and does not start with a label.
    // both lines stay on their own lines, in both languages.
    assertBodiesStayOnTheirOwnLines(["the steps are as follows:", "make a temporary folder"]);
});

test("test_a_label_in_the_middle_of_a_line_is_not_a_label", () => {
    // Scenario: "Note:" in the middle of a line does not stop the join.
    // the first line holds "Note:" after other words and does not end with a colon.
    // the two lines join into one line, in both languages.
    assertBodiesJoinIntoOneLine(["see Note: the total is added", "and the sum is shown"], "see Note: the total is added and the sum is shown");
});

test("test_a_url_with_a_colon_in_the_middle_of_a_line_is_not_a_label", () => {
    // Scenario: a URL at the start of a line has a colon, and it is not a label.
    // the first line starts with a URL and the second line is plain text.
    // the two lines join into one line, in both languages.
    assertBodiesJoinIntoOneLine(["https://example.com:8080/a is the address", "of the test server"], "https://example.com:8080/a is the address of the test server");
});

test("test_no_join_after_a_line_that_ends_with_a_url_colon", () => {
    // Scenario: a line that ends with a colon after a URL is a line that ends with a colon: no join.
    // the first line ends with "https://example.com:" and the second line is plain text.
    // both lines stay on their own lines, in both languages.
    assertBodiesStayOnTheirOwnLines(["open the server at https://example.com:", "8080 is the port"]);
});

test("test_an_empty_comment_line_ends_the_run", () => {
    // Scenario: an empty comment line between two paragraphs keeps the paragraphs apart.
    // the source has a line, an empty comment line, and a second line.
    // the three lines stay as they are, in both languages.
    assertBodiesStayOnTheirOwnLines(["the first paragraph", "", "the second paragraph"]);
});

test("test_a_list_item_is_not_joined_to_the_line_before_it", () => {
    // Scenario: a list item with a dash, a number or a letter starts its own line.
    // for each list marker, the source has a plain line and then a list item.
    // both lines stay on their own lines, in both languages.
    for (const listItem of ["- the first item", "* the first item", "1. the first item", "2) the first item", "a. the first item"])
        assertBodiesStayOnTheirOwnLines(["the items are", listItem]);
});

test("test_a_list_item_head_is_joined_to_its_wrapped_continuation", () => {
    // Scenario: the wrapped second line of one list item joins the list item line.
    // the first line is a list item and the second line is plain text.
    // the two lines join into one line, in both languages.
    assertBodiesJoinIntoOneLine(["- the first item is long and", "wraps over two lines"], "- the first item is long and wraps over two lines");
});

test("test_no_join_after_a_line_that_ends_a_sentence", () => {
    // Scenario: a line that ends with a full stop, a question mark or an exclamation mark is not joined to the line below it.
    // for each end mark, the source has a sentence line and then a second line.
    // both lines stay on their own lines, in both languages.
    for (const sentence of ["The total is added.", "Is the total added?", "The total is added!"])
        assertBodiesStayOnTheirOwnLines([sentence, "The sum is shown"]);
});

test("test_no_join_after_a_sentence_end_that_has_a_closing_bracket", () => {
    // Scenario: a sentence end with a closing bracket or quote after the full stop counts as a sentence end.
    // the first line ends with ".)" and the second line is plain text.
    // both lines stay on their own lines, in both languages.
    assertBodiesStayOnTheirOwnLines(["The total is added (as before.)", "The sum is shown"]);
});

test("test_a_line_that_ends_with_e_g_is_not_a_sentence_end", () => {
    // Scenario: "e.g." at the end of a line does not stop the join, and the join has one space.
    // the first line ends with "e.g." and the second line is plain text.
    // the two lines join into one line with one space, in both languages.
    assertBodiesJoinIntoOneLine(["use a tool, e.g.", "the compiler"], "use a tool, e.g. the compiler");
});

test("test_a_line_that_ends_with_i_e_is_not_a_sentence_end", () => {
    // Scenario: "i.e." at the end of a line does not stop the join, and the join has one space.
    // the first line ends with "i.e." and the second line is plain text.
    // the two lines join into one line with one space, in both languages.
    assertBodiesJoinIntoOneLine(["use a tool, i.e.", "the compiler"], "use a tool, i.e. the compiler");
});

test("test_a_line_that_ends_with_three_dots_is_not_a_sentence_end", () => {
    // Scenario: "..." at the end of a line does not stop the join, and the join has one space.
    // the first line ends with "..." and the second line is plain text.
    // the two lines join into one line with one space, in both languages.
    assertBodiesJoinIntoOneLine(["wait for the server...", "and then go on"], "wait for the server... and then go on");
});

test("test_commented_out_typescript_code_wrapped_over_two_lines_is_not_joined", () => {
    // Scenario: a commented-out call that wraps over two lines stays as it is.
    // the source has a call that opens on the first line and closes on the second line.
    // the text stays as it is.
    const source = ["// runTool(alphaArgument,", "//     betaArgument);"].join("\n");
    assert.equal(applyReflowToSource(source, "sample.ts").text, source);
});

test("test_commented_out_python_code_wrapped_over_two_lines_is_not_joined", () => {
    // Scenario: a commented-out def that wraps over two lines stays as it is.
    // the source has a def whose first line ends with a comma and whose second line ends with a colon.
    // the text stays as it is.
    const source = ["# def run_diarization(wav: Path, cache: Path,", "#                     device: str) -> list[dict]:"].join("\n");
    assert.equal(applyReflowToSource(source, "sample.py").text, source);
});

test("test_commented_out_python_call_wrapped_over_two_lines_is_not_joined", () => {
    // Scenario: a commented-out call that wraps over two lines stays as it is.
    // the source has a call with a trailing comma on the first line and the end of the call on the second line.
    // the text stays as it is.
    const source = ["# run_diarization(wav, cache,", "#                 device)"].join("\n");
    assert.equal(applyReflowToSource(source, "sample.py").text, source);
});

test("test_an_indented_comment_is_never_joined", () => {
    // Scenario: wrapped prose that is indented with spaces is a note for the next statement, and it is not joined.
    // the source has two plain lines with four spaces before the marker.
    // both lines stay on their own lines, in both languages.
    assertBodiesStayOnTheirOwnLines(["give the user name", "expect one name message"], "    ");
});

test("test_an_indented_comment_with_a_tab_is_never_joined", () => {
    // Scenario: wrapped prose that is indented with a tab is a note for the next statement, and it is not joined.
    // the source has two plain lines with a tab before the marker.
    // both lines stay on their own lines, in both languages.
    assertBodiesStayOnTheirOwnLines(["give the user name", "expect one name message"], "\t");
});

test("test_an_indented_comment_with_one_space_is_never_joined", () => {
    // Scenario: the smallest indent counts as an indent.
    // the source has two plain lines with one space before the marker.
    // both lines stay on their own lines, in both languages.
    assertBodiesStayOnTheirOwnLines(["give the user name", "expect one name message"], " ");
});

test("test_a_long_indented_line_is_still_counted_over_the_word_limit", () => {
    // Scenario: an indented line that is long on its own is still reported.
    // the source has one indented line of 40 words.
    // the report holds one run for that line.
    const longBody = "word ".repeat(40).trim();
    for (const language of listCommentLanguages()) {
        const marker = language === CommentLanguage.Python ? "#" : "//";
        const path = language === CommentLanguage.Python ? "sample.py" : "sample.ts";
        const { runs } = applyReflowToSource(`    ${marker} ${longBody}`, path);
        assert.equal(runs.length, 1, language);
    }
});

test("test_wrapped_prose_at_column_zero_without_a_sentence_end_still_joins", () => {
    // Scenario: a comment block at column 0 that is wrapped prose joins into one line.
    // the source has three plain lines at column 0, none of them ends a sentence.
    // the three lines join into one line, in both languages.
    assertBodiesJoinIntoOneLine(["the header of this file", "tells what the file does", "for the reader"], "the header of this file tells what the file does for the reader");
});

test("test_a_column_zero_doc_comment_joins_up_to_each_sentence_end", () => {
    // Scenario: a doc comment above a function joins its wrapped lines up to each sentence end.
    // the source has a sentence that wraps over two lines, then a second sentence on its own line.
    // the output has two lines: the first sentence joined, and the second sentence.
    for (const language of listCommentLanguages()) {
        const joined = listJoinedBodies(["Builds the list and", "returns it.", "Throws when it is empty."], "", language);
        assert.deepEqual(joined, ["Builds the list and returns it.", "Throws when it is empty."], language);
    }
});

test("test_a_line_that_a_past_run_already_joined_stays_as_it_is", () => {
    // Scenario: a line that holds a label and a sentence end in the middle is one line, and it is not split again.
    // the source has one long line with "Scenario:", a sentence end and "Steps:" inside.
    // the text stays as it is.
    const source = "// Scenario: the total is added.  Steps: make a folder.";
    for (const language of listCommentLanguages()) {
        const marker = language === CommentLanguage.Python ? "#" : "//";
        const path = language === CommentLanguage.Python ? "sample.py" : "sample.ts";
        const line = source.replace("//", marker);
        assert.equal(applyReflowToSource(line, path).text, line, language);
    }
});

test("test_a_block_comment_does_not_join_after_a_sentence_end", () => {
    // Scenario: lines of a /* */ block follow the same rule: a sentence end stops the join.
    // the block has a sentence that ends with a full stop and a second line.
    // the output keeps two body lines with no empty line between them.
    const source = ["/*", "  The total is added.", "  The sum is shown", "*/"].join("\n");
    assert.equal(applyReflowToSource(source, "sample.css").text, source);
});

test("test_a_block_comment_joins_wrapped_prose", () => {
    // Scenario: lines of a /* */ block that wrap without a sentence end still join.
    // the block has two plain lines.
    // the output has one body line.
    const source = ["/*", "  The total is added", "  and the sum is shown", "*/"].join("\n");
    const expected = ["/*", "  The total is added and the sum is shown", "*/"].join("\n");
    assert.equal(applyReflowToSource(source, "sample.css").text, expected);
});

test("test_an_indented_block_comment_is_never_joined", () => {
    // Scenario: a /* */ block that is indented keeps each body line.
    // the block is indented with two spaces and has two plain lines.
    // the output keeps two body lines with no empty line between them.
    const source = ["  /*", "    The total is added", "    and the sum is shown", "  */"].join("\n");
    assert.equal(applyReflowToSource(source, "sample.css").text, source);
});
