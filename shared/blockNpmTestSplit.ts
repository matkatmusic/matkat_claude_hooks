// Drops heredoc bodies: the lines after a <<TAG line, up to and including the closing TAG line.
export function removeHeredocs(command: string): string {
    const lines = command.split("\n");
    const kept: string[] = [];
    for (let i = 0; i < lines.length; i++) {
        kept.push(lines[i]);
        // a <<< here-string is not a heredoc
        // const tag = lines[i].match(/<<(-?)\s*(['"]?)(\w+)\2/);
        const tag = lines[i].match(/(?<!<)<<(-?)(?!<)\s*(['"]?)(\w+)\2/);
        if (!tag)
            continue;
        const stripsLeadingTabs = tag[1] === "-";
        const closingTag = tag[3];
        i = findHeredocEnd(lines, i, closingTag, stripsLeadingTabs);
    }
    return kept.join("\n");
}

function findHeredocEnd(lines: string[], openingIndex: number, closingTag: string, stripsLeadingTabs: boolean): number {
    let i = openingIndex;
    while (true) {
        i++;
        const isPastEnd = i >= lines.length;
        if (isPastEnd)
            break;
        const candidate = stripsLeadingTabs ? lines[i].replace(/^\t+/, "") : lines[i];
        const isClosingLine = candidate === closingTag;
        if (isClosingLine)
            break;
    }
    return i;
}

// Stands in for a space inside quotes, so the later whitespace split keeps the quoted text in one word.
enum Placeholder {
    SpaceInQuote = "\u0000",
}

// Splits a shell line into simple commands at unquoted separators or newlines; strips quotes, keeps their text.
export function splitSimpleCommands(shellLine: string): string[][] {
    const command = removeHeredocs(shellLine);
    const commands = splitCommandTexts(command);
    return splitCommandWords(commands);
}

interface ShellScan {
    command: string;
    index: number;
    commands: string[];
    current: string;
    quote: string | null;
}

function splitCommandTexts(command: string): string[] {
    const scan: ShellScan = { command, index: 0, commands: [], current: "", quote: null };
    for (; scan.index < command.length; scan.index++) {
        const ch = command[scan.index];
        if (scan.quote)
            appendQuotedChar(scan, ch);
        else
            appendUnquotedChar(scan, ch);
    }
    scan.commands.push(scan.current);
    return scan.commands;
}

function appendQuotedChar(scan: ShellScan, ch: string): void {
    const isBackslash = ch === "\\";
    const isInsideDoubleQuote = scan.quote === '"';
    const isEscapeInsideDoubleQuote = isBackslash && isInsideDoubleQuote;
    const isSpace = /\s/.test(ch);
    if (ch === scan.quote)
        scan.quote = null;
    else if (isEscapeInsideDoubleQuote)
        scan.current += scan.command[++scan.index] ?? "";
    else if (isSpace)
        scan.current += Placeholder.SpaceInQuote;
    else
        scan.current += ch;
}

function appendUnquotedChar(scan: ShellScan, ch: string): void {
    const isBackslash = ch === "\\";
    const isSingleQuoteChar = ch === "'";
    const isDoubleQuoteChar = ch === '"';
    const isQuoteChar = isSingleQuoteChar || isDoubleQuoteChar;
    const isSeparator = ";&|()`\n".includes(ch);
    if (isBackslash)
        scan.current += scan.command[++scan.index] ?? "";
    else if (isQuoteChar)
        scan.quote = ch;
    else if (isSeparator)
        pushCommandText(scan);
    else
        scan.current += ch;
}

function pushCommandText(scan: ShellScan): void {
    scan.commands.push(scan.current);
    scan.current = "";
}

function splitCommandWords(commands: string[]): string[][] {
    const result: string[][] = [];
    for (let i = 0; i < commands.length; i++) {
        const words = splitWords(commands[i]);
        const hasWords = words.length > 0;
        if (hasWords)
            result.push(words);
    }
    return result;
}

function splitWords(commandText: string): string[] {
    const rawWords = commandText.trim().split(/\s+/);
    const words: string[] = [];
    for (let j = 0; j < rawWords.length; j++) {
        const isEmpty = rawWords[j] === "";
        if (!isEmpty)
            words.push(rawWords[j].replaceAll(Placeholder.SpaceInQuote, " "));
    }
    return words;
}
