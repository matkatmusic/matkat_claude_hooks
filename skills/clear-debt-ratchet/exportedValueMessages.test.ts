// The debt messages on exported values are split from the local debt messages.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listFlaggedExportedValues, listLocalMessages } from "./exportedValueMessages.ts";
import { createMessage, createValue } from "./exportedValueMessagesTestHelpers.ts";

test("test_message_on_exported_value_line_is_not_local", () => {
    // The message sits on the line of the exported value.
    const local = listLocalMessages([createMessage(2)], [createValue("LIMIT", 2, 2)]);
    // No message is local.
    assert.deepEqual(local, []);
});

test("test_message_on_other_line_is_local", () => {
    // One message sits above the exported value and one sits below it.
    const messages = [createMessage(1), createMessage(3)];
    const local = listLocalMessages(messages, [createValue("LIMIT", 2, 2)]);
    // Both messages are local.
    assert.deepEqual(local, messages);
});

test("test_message_inside_many_line_exported_object_is_not_local", () => {
    // The messages sit on the first, a middle and the last line of the object.
    const messages = [createMessage(2), createMessage(4), createMessage(5)];
    const local = listLocalMessages(messages, [createValue("CHECKS", 2, 5)]);
    // No message is local.
    assert.deepEqual(local, []);
});

test("test_exported_value_without_message_is_not_flagged", () => {
    // Two messages sit on the first value and none on the second value.
    const flaggedValue = createValue("LIMIT", 1, 2);
    const values = [flaggedValue, createValue("NAME", 3, 3)];
    const flagged = listFlaggedExportedValues([createMessage(1), createMessage(2)], values);
    // The list holds the first value one time.
    assert.deepEqual(flagged, [flaggedValue]);
});
