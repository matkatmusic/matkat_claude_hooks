import assert from "node:assert/strict";
import { test } from "node:test";
import type { Row } from "./strangerConstants.ts";
import { addRow, containsAssistantText, countEvidence, findEvidence } from "./strangerEvidence.ts";

function getHookRecord() {
    return { type: "attachment", attachment: { type: "hook_blocking_error", hookEvent: "Stop", text: "Type errors remain" } };
}

function getErrorRecord() {
    return { type: "user", message: { content: [{ type: "tool_result", is_error: true, content: "Test runners are blocked" }] } };
}

function test_findEvidenceAndCountEvidenceMatchHookAttachmentsByEvent(): void {
    const hookRecord = getHookRecord();
    assert.notEqual(findEvidence([hookRecord], "Type errors", "Stop"), undefined);
    assert.equal(findEvidence([hookRecord], "Type errors", "PostToolUse"), undefined);
    assert.equal(countEvidence([hookRecord, hookRecord], "Type errors", "Stop"), 2);
}

function test_findEvidenceReadsToolErrorsOnlyWhenNoEventIsGiven(): void {
    const errorRecord = getErrorRecord();
    assert.notEqual(findEvidence([errorRecord], "Test runners"), undefined);
    assert.equal(findEvidence([errorRecord], "Test runners", "Stop"), undefined);
}

function test_addRowJoinsEvidenceIntoOneLineAndContainsAssistantTextFindsReplyText(): void {
    const rows: Row[] = [];
    addRow(rows, 1, "hook", null, true, "a\n  b");
    assert.equal(rows[0]!.evidence, "a b");
    const reply = { type: "assistant", message: { content: [{ type: "text", text: "Task #20 is still open" }] } };
    assert.equal(containsAssistantText([reply], "still open"), true);
    assert.equal(containsAssistantText([getHookRecord()], "still open"), false);
}

test("findEvidence and countEvidence match hook attachments by event", test_findEvidenceAndCountEvidenceMatchHookAttachmentsByEvent);
test("findEvidence reads tool errors only when no event is given", test_findEvidenceReadsToolErrorsOnlyWhenNoEventIsGiven);
test("addRow joins the evidence into one line and containsAssistantText finds reply text", test_addRowJoinsEvidenceIntoOneLineAndContainsAssistantTextFindsReplyText);
