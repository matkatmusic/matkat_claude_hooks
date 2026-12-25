// The --debt-order flag of the debt report.
import type { DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { getWorkTypeOfLine, WorkType } from "../skills/clear-debt-ratchet/workTypes.ts";
import { buildFileNameLog } from "./fileNameLayer.ts";

export enum DebtOrder {
    FileNameFirst = "fileNameFirst",
    AllDebt = "allDebt",
}

export function readDebtOrderFlag(programArguments: string[]): DebtOrder {
    const flagStart = "--debt-order";
    for (const programArgument of programArguments) {
        if (!programArgument.startsWith(flagStart))
            continue;
        const value = programArgument.slice(flagStart.length + 1);
        const isUnknownValue = !Object.values(DebtOrder).includes(value as DebtOrder);
        if (isUnknownValue)
            throw new Error(`Unknown debt order: "${value}". Use one of: ${Object.values(DebtOrder).join(", ")}`);
        return value as DebtOrder;
    }
    return DebtOrder.FileNameFirst;
}

function containsExactMessage(detail: DebtLog["details"][string], text: string): boolean {
    for (const entry of detail.eslintMessages ?? []) {
        if (entry.message === text)
            return true;
    }
    return false;
}

function isUnparsed(detail: DebtLog["details"][string]): boolean {
    const firstMessage = detail.eslintMessages?.[0]?.message ?? "";
    return /^(Parsing error:|invalid-syntax )/.test(firstMessage);
}

// A disable comment can hide a bad name from the full scan. Returns the paths that got a line.
export async function addHiddenNameLines(details: DebtLog["details"], files: string[], repoRoot: string): Promise<string[]> {
    const nameLog = await buildFileNameLog(files, repoRoot);
    const addedPaths: string[] = [];
    for (const [path, nameDetail] of Object.entries(nameLog?.details ?? {})) {
        const detail = details[path];
        const [nameMessage] = nameDetail.eslintMessages!;
        const isSkipped = isUnparsed(detail) || containsExactMessage(detail, nameMessage.message);
        if (isSkipped)
            continue;
        detail.eslintMessages!.push(nameMessage);
        detail.eslintLines.push(nameMessage.line);
        addedPaths.push(path);
    }
    return addedPaths;
}

// The sort decides no step: the diagram does.
function listRankedTypes(): WorkType[] {
    return [WorkType.FileDoesNotParse, WorkType.LongFunction, WorkType.CodeShape, WorkType.FunctionName, WorkType.SameFunctionName, WorkType.TopLevelFileDebt, WorkType.Other, WorkType.TypeScriptOnly, WorkType.PythonOnly, WorkType.LongFile, WorkType.TestDebt, WorkType.FileName];
}

function computeRank(path: string, message: string): number {
    return listRankedTypes().indexOf(getWorkTypeOfLine(`${path}: ${message}`));
}

export function sortDebtDetails(details: DebtLog["details"]): void {
    for (const [path, detail] of Object.entries(details)) {
        const messages = detail.eslintMessages ?? [];
        function compareRanks(first: { message: string }, second: { message: string }): number {
            return computeRank(path, first.message) - computeRank(path, second.message);
        }
        messages.sort(compareRanks);
        const lines: number[] = [];
        for (const entry of messages)
            lines.push(entry.line);
        detail.eslintLines = lines;
    }
}
