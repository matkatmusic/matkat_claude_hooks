// The debt messages on exported values are split from the local debt messages.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { EslintMessage } from "../../debt-ratchet/debtEslint.ts";
import type { ExportedValue } from "./exportedValues.ts";
import { listFlaggedExportedValues, listLocalMessages } from "./exportedValueMessages.ts";

function createMessage(line: number): EslintMessage {
    return { line, column: 1, message: "debt" };
}

function createValue(name: string, firstLine: number, lastLine: number): ExportedValue {
    return { name, firstLine, lastLine };
}

function assertMessageOnExportedValueLineIsNotLocal(): void {
    // The message sits on the line of the exported value.
    const local = listLocalMessages([createMessage(2)], [createValue("LIMIT", 2, 2)]);
    // No message is local.
    assert.deepEqual(local, []);
}

function assertMessageOnOtherLineIsLocal(): void {
    // One message sits above the exported value and one sits below it.
    const messages = [createMessage(1), createMessage(3)];
    const local = listLocalMessages(messages, [createValue("LIMIT", 2, 2)]);
    // Both messages are local.
    assert.deepEqual(local, messages);
}

function assertMessageInsideManyLineExportedObjectIsNotLocal(): void {
    // The messages sit on the first, a middle and the last line of the object.
    const messages = [createMessage(2), createMessage(4), createMessage(5)];
    const local = listLocalMessages(messages, [createValue("CHECKS", 2, 5)]);
    // No message is local.
    assert.deepEqual(local, []);
}

function assertExportedValueWithoutMessageIsNotFlagged(): void {
    // Two messages sit on the first value and none on the second value.
    const flaggedValue = createValue("LIMIT", 1, 2);
    const values = [flaggedValue, createValue("NAME", 3, 3)];
    const flagged = listFlaggedExportedValues([createMessage(1), createMessage(2)], values);
    // The list holds the first value one time.
    assert.deepEqual(flagged, [flaggedValue]);
}

function main(): void {
    test("test_message_on_exported_value_line_is_not_local", assertMessageOnExportedValueLineIsNotLocal);
    test("test_message_on_other_line_is_local", assertMessageOnOtherLineIsLocal);
    test("test_message_inside_many_line_exported_object_is_not_local", assertMessageInsideManyLineExportedObjectIsNotLocal);
    test("test_exported_value_without_message_is_not_flagged", assertExportedValueWithoutMessageIsNotFlagged);
}

if (import.meta.main) {
    main();
}
