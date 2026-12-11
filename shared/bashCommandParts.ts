import { basename } from "node:path";
import { removeHeredocs, splitSimpleCommands } from "./blockNpmTestSplit.ts";
import { countFlagWords, removeLeadingWords } from "./blockNpmTestLeadingWords.ts";

// One simple command: its program, its arguments, the targets of its redirects, and all words without the targets.
export interface CommandPart {
    programName: string;
    args: string[];
    targets: string[];
    words: string[];
}

// Each marker stands in for a redirect sign, a paren, a pipe, ||, a lone &, ; or a line end that is outside quotes.
export enum Marker {
    Redirect = "\u0001",
    Open = "\u0002",
    Close = "\u0003",
    Pipe = "\u0004",
    Background = "\u0005",
    End = "\u0006",
}

// Comments and copies of one output to another (2>&1, >&$fd) are dropped: they write no file.
function markRedirects(command: string): string {
    // The splitter removes heredoc bodies again, so the <<TAG word must go too.
    const withoutHeredocs = removeHeredocs(command).replace(/<<-?\s*(['"]?)\w+\1/g, "");
    // Replaced: unquoted parens are marked too, so bashFolders.ts can keep a cd inside its subshell.
    // const quotedDroppedOrRedirect = /('[^']*'|"(?:\\.|[^"\\])*"|\\.)|((?<![^\s;&|(])#[^\n]*|\d*>&\s*(?:\d+-?|-|\$\w+)(?![\w./$-]))|(?:(?<![^\s;&|(])\d+)?(?:&>>?|>>?[&|]?)/g;
    // function replaceWithMarker(_match: string, quotedText: string | undefined, droppedText: string | undefined): string {
    //     if (droppedText !== undefined)
    //         return "";
    //     return quotedText ?? ` ${Marker.Redirect} `;
    // }
    // return withoutHeredocs.replace(quotedDroppedOrRedirect, replaceWithMarker);
    const quotedDroppedParenOrRedirect =/('[^']*'|"(?:\\.|[^"\\])*"|\\.)|((?<![^\s;&|(])#[^\n]*|\d*>&\s*(?:\d+-?|-|\$\w+)(?![\w./$-]))|([()])|(?:(?<![^\s;&|(])\d+)?(?:&>>?|>>?[&|]?)/g;
    function replaceWithMarker(_match: string, quotedText: string | undefined, droppedText: string | undefined, paren: string | undefined): string {
        if (droppedText !== undefined)
            return "";
        if (paren !== undefined)
            // return `;${paren === "(" ? Marker.Open : Marker.Close};`;
            // parens around the marker split it off, and markJoins reads no line end there
            return `(${paren === "(" ? Marker.Open : Marker.Close}(`;
        return quotedText ?? ` ${Marker.Redirect} `;
    }
    return withoutHeredocs.replace(quotedDroppedParenOrRedirect, replaceWithMarker);
}

function removeWrapperWords(words: string[]): string[] {
    const rest = removeLeadingWords(words);
    const isBunX = rest[0] === "bun" && rest[1] === "x";
    // const isOneWordWrapper = rest[0] === "bunx" || rest[0] === "npx" || rest[0] === "sudo";
    const isOneWordWrapper = rest[0] === "bunx" || rest[0] === "npx" || rest[0] === "sudo" || rest[0] === "builtin";
    const isWrapper = isBunX || isOneWordWrapper;
    if (!isWrapper)
        return rest;
    const wrapperLength = isBunX ? 2 : 1;
    return rest.slice(wrapperLength + countFlagWords(rest, wrapperLength));
}

function parseCommandPart(words: string[]): CommandPart {
    const targets: string[] = [];
    const commandWords: string[] = [];
    for (let i = 0; i < words.length; i++) {
        const isRedirect = words[i] === Marker.Redirect;
        if (isRedirect)
            targets.push(words[++i] ?? "");
        else
            commandWords.push(words[i]);
    }
    const [program = "", ...args] = removeWrapperWords(commandWords);
    // return { programName: basename(program), args, targets };
    return { programName: basename(program), args, targets, words: commandWords };
}

// && carries a cd to the next command. A pipe, || and a lone & do not. markRedirects runs first, so each sign left is a join.
// A line end after a join sign belongs to that sign.
// Replaced: ; and line ends are marked too, so a conditional cd ends with its chain.
// function markJoins(command: string): string {
//     function replaceJoin(_match: string, quotedText: string | undefined, join: string | undefined): string {
//         if (join === undefined)
//             return quotedText as string;
//         if (join === "&&")
//             return join;
//         return `;${join === "&" ? Marker.Background : Marker.Pipe};`;
//     }
//     return command.replace(/('[^']*'|"(?:\\.|[^"\\])*"|\\.)|(&&|\|\||\|&?|&)/g, replaceJoin);
// }
function markJoins(command: string): string {
    function replaceJoin(_match: string, quotedText: string | undefined, join: string | undefined, end: string | undefined): string {
        if (end !== undefined)
            return `;${Marker.End};`;
        if (join === undefined)
            return quotedText as string;
        if (join === "&&")
            return join;
        return `;${join === "&" ? Marker.Background : Marker.Pipe};`;
    }
    return command.replace(/('[^']*'|"(?:\\.|[^"\\])*"|\\[\s\S])|(?:(&&|\|\||\|&?|&)\s*)|([;\n])/g, replaceJoin);
}

// `x` is a subshell too. markRedirects runs first, so no comment holds a backtick here.
function markBackticks(command: string): string {
    let isInBackticks = false;
    function replaceBacktick(_match: string, quotedText: string | undefined): string {
        if (quotedText !== undefined)
            return quotedText;
        isInBackticks = !isInBackticks;
        return `;${isInBackticks ? Marker.Open : Marker.Close};`;
    }
    return command.replace(/('[^']*'|"(?:\\.|[^"\\])*"|\\.)|`/g, replaceBacktick);
}

export function listCommandParts(command: string): CommandPart[] {
    const parts: CommandPart[] = [];
    // for (const words of splitSimpleCommands(markRedirects(command)))
    // for (const words of splitSimpleCommands(markBackticks(markRedirects(command))))
    for (const words of splitSimpleCommands(markBackticks(markJoins(markRedirects(command)))))
        parts.push(parseCommandPart(words));
    return parts;
}
