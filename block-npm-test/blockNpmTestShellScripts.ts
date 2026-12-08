import { splitSimpleCommands } from "./blockNpmTestSplit.ts";

function isShellScriptCommand(words: string[]): boolean {
    const shells = new Set(["bash", "sh", "zsh"]);
    const isShell = shells.has(words[0]);
    const flag = words[1] ?? "";
    const startsWithDash = flag.startsWith("-");
    const isLongFlag = flag.startsWith("--");
    const hasCommandLetter = flag.includes("c");
    const isDashFlagWithC = startsWithDash && hasCommandLetter;
    const isCommandFlag = isDashFlagWithC && !isLongFlag;
    const isShellScript = isShell && isCommandFlag;
    return isShellScript;
}

// bash -c "a && b" becomes the simple commands of "a && b", in place.
export function parseShellScripts(commands: string[][]): string[][] {
    const result: string[][] = [];
    for (const words of commands) {
        const isShellScript = isShellScriptCommand(words);
        if (isShellScript) {
            const script = words.slice(2).join(" ");
            result.push(...parseShellScripts(splitSimpleCommands(script)));
        }
        else if (words[0] === "eval")
            result.push(...parseShellScripts(splitSimpleCommands(words.slice(1).join(" "))));
        else
            result.push(words);
    }
    return result;
}
