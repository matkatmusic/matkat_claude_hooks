// test-helpers
import { writeFileSync } from "node:fs";

export function writeObserveScript(scriptPath: string, seenPath: string): void {
    writeFileSync(
        scriptPath,
        `import { readFileSync, writeFileSync } from "node:fs";
     const input = JSON.parse(readFileSync(0, "utf8"));
     writeFileSync("${seenPath}", JSON.stringify(input.tool_input));`,
    );
}
