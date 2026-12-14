// test-helpers
import { readdirSync } from "node:fs";

export function listTypeScriptFileNames(folder: string): string[] {
    const typeScriptFileNames: string[] = [];
    for (const name of readdirSync(folder)) {
        const isTypeScriptFile = name.endsWith(".ts");
        if (isTypeScriptFile)
            typeScriptFileNames.push(name);
    }
    return typeScriptFileNames;
}

// export function listGroupLines(stdout: string): string[] {
//     const groupLines: string[] = [];
//     for (const line of stdout.split("\n")) {
//         const isGroupLine = line.startsWith("name group: ");
//         if (isGroupLine)
//             groupLines.push(line);
//     }
//     return groupLines;
// }
export function listNameGroups(stdout: string): { newPaths: string[]; listedPaths: string[] }[] {
    return JSON.parse(stdout).nameGroups;
}
