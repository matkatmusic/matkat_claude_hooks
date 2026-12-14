// test-helpers
import { RuleGroup, type CheckItem } from "./checkBatch.ts";

export function createItem(line: number, fields: Partial<CheckItem> = {}): CheckItem {
    return { path: "a.py", pathIndex: 0, line, group: RuleGroup.Other, rule: "a rule", place: `line ${line}`, functionKey: undefined, ...fields };
}

export function createItems(count: number, fields: Partial<CheckItem> = {}): CheckItem[] {
    const items: CheckItem[] = [];
    for (let line = 1; line <= count; line++)
        items.push(createItem(line, fields));
    return items;
}
