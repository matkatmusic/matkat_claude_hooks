// Orders, batches and formats the messages of the Python check.

// The order of the members is the order of the work.
export enum RuleGroup {
    TestLoss = "testLoss",
    Unparsed = "unparsed",
    TypeError = "typeError",
    TestForm = "testForm",
    TooLong = "tooLong",
    FunctionName = "functionName",
    Calls = "calls",
    TopLevelVariable = "topLevelVariable",
    LongComment = "longComment",
    Other = "other",
}

export interface CheckItem { path: string; pathIndex: number; line: number; group: RuleGroup; rule: string; place: string; functionKey: string | undefined }
export interface Rule { group: RuleGroup; rule: string; note: string }
export interface Batch { batch: CheckItem[]; waitingCount: number }

function getMessageLimit(): number {
    return 25;
}

function getGroupOfMessage(message: string): RuleGroup {
    const isTestForm = message.startsWith("A test file holds only imports");
    const isNamedTestBody = message.startsWith("Write the test body inside test");
    const isAnyTestForm = isTestForm || isNamedTestBody;
    if (isAnyTestForm)
        return RuleGroup.TestForm;
    const isFunctionName = message.startsWith("Function names need a verb");
    if (isFunctionName)
        return RuleGroup.FunctionName;
    // const isCall = /^(Use a for loop|Pass a named function|One named boolean|Name the regex|Assign the call result|Put the condition|Break the chain)/.test(message);
    const isCall = /^(Use a for loop|Pass a named function|One named boolean|Name the regex|Assign the call result|Put the condition|Break the chain)/.test(message);
    if (isCall)
        return RuleGroup.Calls;
    const isTopLevel = message.startsWith("No global variables");
    return isTopLevel ? RuleGroup.TopLevelVariable : RuleGroup.Other;
}

// The "too many lines" text names its function, so all of them share one sentence.
export function getRuleOfMessage(message: string): Rule {
    // eslint also says "Arrow function", "Method 'x'" and "Async function 'x'"
    const tooLong = message.match(/^.* has too many lines \((\d+)\)\. Maximum allowed is (\d+)\.$/);
    if (tooLong)
        return { group: RuleGroup.TooLong, rule: `A function has too many lines. Maximum allowed is ${tooLong[2]}.`, note: ` (${tooLong[1]} lines)` };
    return { group: getGroupOfMessage(message), rule: message, note: "" };
}

function compareItems(first: CheckItem, second: CheckItem): number {
    const order = Object.values(RuleGroup);
    return order.indexOf(first.group) - order.indexOf(second.group) || first.pathIndex - second.pathIndex || first.line - second.line;
}

function removeRepeats(items: CheckItem[]): CheckItem[] {
    const itemsByKey = new Map<string, CheckItem>();
    for (const item of items)
        itemsByKey.set(`${item.pathIndex}|${item.line}|${item.rule}|${item.place}`, item);
    return [...itemsByKey.values()];
}

// All messages of one function go into the same batch.
function addWithFunction(picked: Set<CheckItem>, item: CheckItem, items: CheckItem[]): void {
    picked.add(item);
    if (item.functionKey === undefined)
        return;
    for (const other of items) {
        const isSameFunction = other.functionKey === item.functionKey;
        if (isSameFunction)
            picked.add(other);
    }
}

function listPickedInOrder(ordered: CheckItem[], picked: Set<CheckItem>): CheckItem[] {
    const batch: CheckItem[] = [];
    for (const item of ordered) {
        const isPicked = picked.has(item);
        if (isPicked)
            batch.push(item);
    }
    return batch;
}

export function selectBatch(items: CheckItem[], messageLimit = getMessageLimit()): Batch {
    const ordered = removeRepeats(items).sort(compareItems);
    const picked = new Set<CheckItem>();
    for (const item of ordered) {
        const isFull = picked.size >= messageLimit;
        if (isFull)
            break;
        addWithFunction(picked, item, ordered);
    }
    const batch = listPickedInOrder(ordered, picked);
    return { batch, waitingCount: ordered.length - batch.length };
}

function comparePaths(first: CheckItem, second: CheckItem): number {
    return first.pathIndex - second.pathIndex;
}

function collectPlaces(batch: CheckItem[]): Map<string, Map<string, string[]>> {
    const rulesByPath = new Map<string, Map<string, string[]>>();
    for (const item of [...batch].sort(comparePaths)) {
        const placesByRule = rulesByPath.get(item.path) ?? new Map<string, string[]>();
        rulesByPath.set(item.path, placesByRule);
        const places = placesByRule.get(item.rule) ?? [];
        placesByRule.set(item.rule, places);
        places.push(item.place);
    }
    return rulesByPath;
}

function formatRules(placesByRule: Map<string, string[]>): string[] {
    const lines: string[] = [];
    for (const [rule, places] of placesByRule) {
        lines.push(`  ${rule}`);
        for (const place of places)
            lines.push(`    ${place}`);
    }
    return lines;
}

export function formatBatch(batch: CheckItem[], waitingCount: number): string[] {
    const lines: string[] = [];
    for (const [path, placesByRule] of collectPlaces(batch))
        lines.push(path, ...formatRules(placesByRule));
    const hasWaiting = waitingCount > 0;
    if (hasWaiting)
        lines.push(`${waitingCount} more after these. Fix these, then run the command again.`);
    return lines;
}
