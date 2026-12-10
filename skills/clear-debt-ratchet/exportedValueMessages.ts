// A debt message has no rule id, so its line tells whether it is on an exported value.
import type { EslintMessage } from "../../debt-ratchet/debtEslint.ts";
import type { ExportedValue } from "./exportedValues.ts";
import type { FixFacts } from "./buildFixPrompt.ts";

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

// The export facts of one fix prompt: values to keep, values to fix, and function names to pick.
export function getExportFacts(messages: EslintMessage[], values: ExportedValue[], exportedFunctionsToName: string[]): Pick<FixFacts, "exportedValueNames" | "flaggedExportedValueNames" | "exportedFunctionsToName"> {
    const flaggedExportedValueNames = listExportedValueNames(listFlaggedExportedValues(messages, values));
    const exportedValueNames = listUnflaggedNames(listExportedValueNames(values), flaggedExportedValueNames);
    return { exportedValueNames, flaggedExportedValueNames, exportedFunctionsToName };
}

// The exports with no debt: a fix helper must not rename them.
export function listUnflaggedNames(names: string[], flaggedNames: string[]): string[] {
    const unflaggedNames: string[] = [];
    for (const name of names) {
        const isFlagged = flaggedNames.includes(name);
        if (!isFlagged)
            unflaggedNames.push(name);
    }
    return unflaggedNames;
}
