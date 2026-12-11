// test-helpers
import { readWordLimit } from "./commentText.ts";

// The limit is a user setting, so each long comment below is built from it.
export function buildWordsAtLimit(): string {
    const words: string[] = [];
    const wordLimit = readWordLimit();
    for (let n = 0; n < wordLimit; n += 1)
        words.push(`word${n}`);
    return words.join(" ");
}

export function buildPonytailSource(): string {
    const wordsAtLimit = buildWordsAtLimit();
    return [
    // "// Consent gate for the two impure stages (script re-execution and git",
        `// ${wordsAtLimit} Consent gate for the two impure stages (script re-execution and git`,
        "// shell-outs). Defaults ON so the CLI and tests behave exactly as before;",
        "// ponytail: process-wide switch, not per-call threading — builds are",
        "// synchronous, thread an options object through if that changes.",
        "let allowed = true;",
    ].join("\n");
}
