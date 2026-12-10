import { test } from "node:test";
import { strict as assert } from "node:assert";
import { checkTaskListId } from "./taskListId.ts";

function assertUnsetIdReturnsMessageNamingVariable() {
    assert.ok(checkTaskListId(undefined)?.includes("CLAUDE_CODE_TASK_LIST_ID"));
}

function assertEmptyIdReturnsMessage() {
    assert.ok(checkTaskListId(""));
}

function assertBadIdReturnsMessageNamingVariableAndValue() {
    assert.ok(checkTaskListId("../tasks")?.includes('"../tasks"'));
    assert.ok(checkTaskListId("ab")?.includes("too short"));
}

function assertSetIdReturnsUndefined() {
    assert.equal(checkTaskListId("my-project"), undefined);
}

test("id unset: returns a message naming the variable", assertUnsetIdReturnsMessageNamingVariable);

test("id empty: returns a message", assertEmptyIdReturnsMessage);

test("bad id: returns a message naming the variable and the value", assertBadIdReturnsMessageNamingVariableAndValue);

test("id set: returns undefined", assertSetIdReturnsUndefined);
