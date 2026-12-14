// Keeps only the debt of one kind in a debt log.
import { DebtKind, getDebtKindOfMessage } from "./debtKinds.ts";
import type { DebtLog } from "./orderDebtFixes.ts";

type Detail = DebtLog["details"][string];

// Long comments and a missing test have no message, so they are other debt.
function filterDetail(detail: Detail, kind: DebtKind): Detail & Required<Pick<Detail, "eslintMessages">> {
    const eslintMessages: NonNullable<Detail["eslintMessages"]> = [];
    const eslintLines: number[] = [];
    for (const eslintMessage of detail.eslintMessages ?? []) {
        const isOfKind = getDebtKindOfMessage(eslintMessage.message) === kind;
        if (!isOfKind)
            continue;
        eslintMessages.push(eslintMessage);
        eslintLines.push(eslintMessage.line);
    }
    const isOther = kind === DebtKind.Other;
    const longCommentLines = isOther ? detail.longCommentLines : [];
    const missingTest = isOther && detail.missingTest;
    return { eslintLines, eslintMessages, longCommentLines, lineCount: detail.lineCount, missingTest };
}

function addFileOfKind(filtered: DebtLog, filePath: string, detail: Detail, kind: DebtKind): void {
    const kept = filterDetail(detail, kind);
    const debtCount = kept.eslintMessages.length + kept.longCommentLines.length + Number(kept.missingTest);
    const hasNoDebt = debtCount === 0;
    if (hasNoDebt)
        return;
    filtered.files[filePath] = debtCount;
    filtered.details[filePath] = kept;
    filtered.total += debtCount;
}

export function filterDebtLog(log: DebtLog, kind: DebtKind): DebtLog {
    const isFunctionName = kind === DebtKind.FunctionName;
    const exportedFunctionsToRename = isFunctionName ? log.exportedFunctionsToRename : [];
    const filtered: DebtLog = { ...log, files: {}, total: 0, details: {}, exportedFunctionsToRename };
    for (const [filePath, detail] of Object.entries(log.details))
        addFileOfKind(filtered, filePath, detail, kind);
    return filtered;
}
