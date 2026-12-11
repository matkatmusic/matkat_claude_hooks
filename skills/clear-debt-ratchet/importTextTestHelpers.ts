// test-helpers
import { readdirSync } from "node:fs";

export function listTsFileNames(repo: string): string[] {
    const tsFileNames: string[] = [];
    for (const name of readdirSync(repo)) {
        const isTsFile = name.endsWith(".ts");
        if (isTsFile)
            tsFileNames.push(name);
    }
    tsFileNames.sort();
    return tsFileNames;
}

export function createImporterText(): string {
    const importerLines = [
        `import { a } from "./diagram-parts.ts";`,
        `import { b } from './diagram-parts';`,
        `import "./diagram-parts.js";`,
        `export * from "./diagram-parts.ts";`,
        "const c = await import(`./diagram-parts.ts`);",
        `const d = require('./diagram-parts');`,
        "",
    ];
    return importerLines.join("\n");
}
