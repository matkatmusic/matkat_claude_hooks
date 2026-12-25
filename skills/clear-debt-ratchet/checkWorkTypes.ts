// The --types flag of checkDebt.ts: a step checks only the debt of its work types.
import { RuleGroup, type CheckItem } from "./checkBatch.ts";
import { getWorkTypeOfLine, WorkType } from "./workTypes.ts";

export function readTypesArgument(programArguments: string[]): WorkType[] {
    const flagIndex = programArguments.indexOf("--types");
    if (flagIndex < 0)
        return [];
    const workTypes: WorkType[] = [];
    for (const word of programArguments[flagIndex + 1].split(",")) {
        const isWorkType = Object.values(WorkType).includes(word as WorkType);
        if (!isWorkType)
            throw new Error(`unknown work type: ${word}`);
        workTypes.push(word as WorkType);
    }
    return workTypes;
}

// Some check items hold a rewritten rule text, so their group gives the type.
function getWorkTypeOfItem(item: CheckItem): WorkType {
    if (item.group === RuleGroup.TooLong)
        return WorkType.LongFunction;
    if (item.group === RuleGroup.LongComment)
        return WorkType.Other;
    if (item.group === RuleGroup.TestLoss)
        return WorkType.TestDebt;
    if (item.group === RuleGroup.Unparsed)
        return WorkType.FileDoesNotParse;
    return getWorkTypeOfLine(`${item.path}: ${item.rule}`);
}

// A type error can come from the edit of the step, so it always stays.
export function filterItemsOfTypes(items: CheckItem[], workTypes: WorkType[]): CheckItem[] {
    if (workTypes.length === 0)
        return items;
    const keptItems: CheckItem[] = [];
    for (const item of items) {
        const isTypeError = item.group === RuleGroup.TypeError;
        const isKept = isTypeError || workTypes.includes(getWorkTypeOfItem(item));
        if (isKept)
            keptItems.push(item);
    }
    return keptItems;
}
