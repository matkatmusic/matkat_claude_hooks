// test-helpers
import ts from "typescript";
import { listExportedValues, type ExportedValue } from "./exportedValues.ts";

export function getExportedValues(lines: string[]): ExportedValue[] {
    // No parent pointers: the function must not need them.
    return listExportedValues(ts.createSourceFile("a.ts", lines.join("\n"), ts.ScriptTarget.ES2022));
}
