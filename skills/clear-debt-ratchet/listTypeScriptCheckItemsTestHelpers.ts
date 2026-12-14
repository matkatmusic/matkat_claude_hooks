// test-helpers
import { RuleGroup, type CheckItem } from "./checkBatch.ts";
import { createFolder } from "./formatDebtCheckTestHelpers.ts";
import { listTypeScriptCheckItems } from "./listTypeScriptCheckItems.ts";

export function listItemsOfFile(name: string, text: string): CheckItem[] {
    const folder = createFolder({ [name]: text });
    return listTypeScriptCheckItems(`${folder}/${name}`, 0);
}

export function listItemsOfGroup(items: CheckItem[], group: RuleGroup): CheckItem[] {
    const groupItems: CheckItem[] = [];
    for (const item of items) {
        const isOfGroup = item.group === group;
        if (isOfGroup)
            groupItems.push(item);
    }
    return groupItems;
}

export function listPlaces(items: CheckItem[]): string[] {
    const places: string[] = [];
    for (const item of items)
        places.push(item.place);
    return places.sort();
}

export function countRules(items: CheckItem[]): number {
    const rules = new Set<string>();
    for (const item of items)
        rules.add(item.rule);
    return rules.size;
}
