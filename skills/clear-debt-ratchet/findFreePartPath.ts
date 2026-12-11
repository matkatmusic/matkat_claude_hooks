// Names the next part file of a split.
import { existsSync } from "node:fs";

// A source part and its test file share one number, so neither name may be taken.
function isPartTaken(stem: string): boolean {
    return existsSync(`${stem}.ts`) || existsSync(`${stem}.test.ts`) || existsSync(`${stem}.spec.ts`);
}

// "a.ts" and "aPart2.ts" both give the next free "aPartN.ts". A test file keeps ".test.ts".
export function findFreePartPath(filePath: string): string {
    const ending = /(\.(test|spec))?\.ts$/.exec(filePath)![0];
    const stem = filePath.slice(0, -ending.length).replace(/Part\d+$/, "");
    let partNumber = 2;
    while (isPartTaken(`${stem}Part${partNumber}`))
        partNumber++;
    return `${stem}Part${partNumber}${ending}`;
}
