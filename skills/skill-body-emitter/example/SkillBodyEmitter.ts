// Prints the whole /say-hello skill body. Use: bun SkillBodyEmitter.ts, with the typed username on stdin.
import { readFileSync } from "node:fs";

export function buildSkillBody(typedText: string): string {
    const trimmedText = typedText.trim();
    const hasTrimmedText = trimmedText !== "";
    if (!hasTrimmedText)
        throw new Error("print 'No username provided.  Pass a `username` after invoking the skill like this: `/say-hello james`'");

    return `print out "hello ${trimmedText}".`;
}

if (import.meta.main)
    process.stdout.write(buildSkillBody(readFileSync(0, "utf8")));
