// The --kind argument of checkDebt.ts, and the items that it keeps.
import { RuleGroup, type CheckItem } from "./checkBatch.ts";
import { DebtKind, getDebtKindOfMessage } from "./debtKinds.ts";

export function readKindArgument(programArguments: string[]): DebtKind | undefined {
    const flagIndex = programArguments.indexOf("--kind");
    const hasNoFlag = flagIndex < 0;
    if (hasNoFlag)
        return undefined;
    const word = programArguments[flagIndex + 1] as DebtKind;
    const isKind = Object.values(DebtKind).includes(word);
    if (!isKind)
        throw new Error(`unknown debt kind: ${word}`);
    return word;
}

// The rule of a long function has no line count, so its group gives the kind.
function getKindOfItem(item: CheckItem): DebtKind {
    const isLongFunction = item.group === RuleGroup.TooLong;
    if (isLongFunction)
        return DebtKind.LongFunction;
    return getDebtKindOfMessage(item.rule);
}

// A file that does not parse has an unknown kind, so it stays.
export function filterItemsOfKind(items: CheckItem[], kind: DebtKind | undefined): CheckItem[] {
    if (kind === undefined)
        return items;
    const keptItems: CheckItem[] = [];
    for (const item of items) {
        const isUnparsed = item.group === RuleGroup.Unparsed;
        const isOfKind = isUnparsed || getKindOfItem(item) === kind;
        if (isOfKind)
            keptItems.push(item);
    }
    return keptItems;
}
