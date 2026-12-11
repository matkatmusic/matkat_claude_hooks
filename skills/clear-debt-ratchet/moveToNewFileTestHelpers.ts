// test-helpers
import { buildSplitTexts } from "./moveToNewFile.ts";
import { createSplitRepo } from "./splitTestHelper.ts";

function getOldText(): string {
    return `// header of a
import { readFileSync } from "node:fs";
import { join } from "node:path";

export function getOne(): number {
    return getTwo().length + getThree();
}

// doc of getTwo
function getTwo(): string {
    return readFileSync(join("a", "b"), "utf8") + getOne();
}

export function getThree(): number { return 3; }
`;
}

// The cut is the blank line 8, below getOne.
export function buildTexts(): { repo: string; texts: Map<string, string> } {
    const repo = createSplitRepo({ "a.ts": getOldText(),"b.test.ts": `import { getThree } from "./a.ts";\ngetThree();\n` });
    return { repo, texts: buildSplitTexts(repo, `${repo}/a.ts`, 8, `${repo}/aPart2.ts`)! };
}
