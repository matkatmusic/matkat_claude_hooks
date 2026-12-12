import type { LineKind } from "./commentLineKinds.ts";

// A `# /// script` block holds live settings in comments, so no line of it is removed.
export function hidePythonScriptBlocks(lines: string[], kinds: LineKind[]): void {
    let isInsideBlock = false;
    for (let index = 0; index < lines.length; index++) {
        const line = lines[index].trim();
        const isBlockStart = /^# \/\/\/ [\w-]+$/.test(line);
        isInsideBlock = (isInsideBlock || isBlockStart) && line.startsWith("#");
        if (isInsideBlock)
            kinds[index] = "other";
        const isBlockEnd = line === "# ///";
        if (isBlockEnd)
            isInsideBlock = false;
    }
}
