// test-helpers
import type { EslintMessage } from "../../debt-ratchet/debtEslint.ts";
import type { ExportedValue } from "./exportedValues.ts";

export function createMessage(line: number): EslintMessage {
    return { line, column: 1, message: "debt" };
}

export function createValue(name: string, firstLine: number, lastLine: number): ExportedValue {
    return { name, firstLine, lastLine };
}
