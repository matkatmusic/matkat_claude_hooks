// A debt message has no rule id, so its line tells whether it is on an exported value.
import type { EslintMessage } from "../../debt-ratchet/debtEslint.ts";
import type { ExportedValue } from "./exportedValues.ts";

export function isMessageOnExportedValue(message: EslintMessage, values: ExportedValue[]): boolean {
    for (const value of values) {
        const isFromFirstLine = message.line >= value.firstLine;
        const isToLastLine = message.line <= value.lastLine;
        const isOnValue = isFromFirstLine && isToLastLine;
        if (isOnValue)
            return true;
    }
    return false;
}

export function listLocalMessages(messages: EslintMessage[], values: ExportedValue[]): EslintMessage[] {
    const localMessages: EslintMessage[] = [];
    for (const message of messages) {
        const isOnValue = isMessageOnExportedValue(message, values);
        if (!isOnValue)
            localMessages.push(message);
    }
    return localMessages;
}

function containsMessageOnValue(messages: EslintMessage[], value: ExportedValue): boolean {
    for (const message of messages) {
        const isOnValue = isMessageOnExportedValue(message, [value]);
        if (isOnValue)
            return true;
    }
    return false;
}

export function listFlaggedExportedValues(messages: EslintMessage[], values: ExportedValue[]): ExportedValue[] {
    const flaggedValues: ExportedValue[] = [];
    for (const value of values) {
        const isFlagged = containsMessageOnValue(messages, value);
        if (isFlagged)
            flaggedValues.push(value);
    }
    return flaggedValues;
}

export function listExportedValueNames(values: ExportedValue[]): string[] {
    const names: string[] = [];
    for (const value of values)
        names.push(value.name);
    return names;
}
