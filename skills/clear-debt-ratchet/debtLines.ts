// One text line for each debt entry, so two scans can be compared.
import type { DebtLog } from "./orderDebtFixes.ts";

function addDebtLinesOfFile(debtLines: string[], filePath: string, detail: DebtLog["details"][string]): void {
    for (const entry of detail.eslintMessages ?? [])
        debtLines.push(`${filePath}:${entry.line}: ${entry.message}`);
        // debtLines.push(`${filePath}: ${entry.message}`);
    // for (let index = 0; index < detail.longCommentLines.length; index++)
    //     debtLines.push(`${filePath}: long comment`);
    for (const line of detail.longCommentLines)
        debtLines.push(`${filePath}:${line}: long comment`);
    if (detail.missingTest)
        debtLines.push(`${filePath}: missing test`);
}

// The same entries with file and message only: the line number after the path goes away.
export function listDebtMessages(debtLines: string[]): string[] {
    const debtMessages: string[] = [];
    for (const debtLine of debtLines)
        debtMessages.push(debtLine.replace(/:\d+: /, ": "));
    return debtMessages;
}

export function listDebtLines(log: DebtLog): string[] {
    const debtLines: string[] = [];
    for (const [filePath, detail] of Object.entries(log.details))
        addDebtLinesOfFile(debtLines, filePath, detail);
    return debtLines.sort();
}
