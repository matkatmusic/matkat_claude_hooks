import { isBashContentWrite } from "../shared/bashContentWrite.ts";

// Regex token vocabulary: named source-string fragments, composed with `+`, wrapped in `new RegExp(...)` only at the end.
class RegexTokens {
    private static instance: RegexTokens | undefined;

    public readonly startAnchor = "^";     // matches the start position
    public readonly wordBoundary = "\\b";  // a transition between a word char and a non-word char
    public readonly wordChar = "\\w";      // one word char: letter, digit, or underscore
    public readonly whitespace = "\\s";    // one whitespace char
    public readonly nonWhitespace = "\\S"; // one NON-whitespace char
    public readonly digit = "\\d";         // one digit, 0-9
    public readonly oneOrMore = "+";       // one or more of the token immediately before it
    public readonly zeroOrMore = "*";      // zero or more of the token immediately before it

    public readonly whitespaceStar = this.whitespace + this.zeroOrMore; // `\s*`: optional spaces
    public readonly whitespacePlus = this.whitespace + this.oneOrMore;  // `\s+`: a run of spaces

    private constructor() {}

    public static getInstance(): RegexTokens {
        if (!RegexTokens.instance)
            RegexTokens.instance = new RegexTokens();
        return RegexTokens.instance;
    }
}

// A negated character class `[^…]`.
function matchNoneOf(chars: string): string {
    return "[^" + chars + "]";
}

// inner must NOT follow.
function assertNoLookahead(inner: string): string {
    return "(?!" + inner + ")";
}

// inner must NOT precede.
function assertNoLookbehind(inner: string): string {
    return "(?<!" + inner + ")";
}

// One of several alternative fragments `(?:a|b|c)`, built with a for loop rather than `.join("|")`.
function matchAnyOf(...alternatives: string[]): string {
    let combined = "";
    for (let i = 0; i < alternatives.length; i++) {
        if (i > 0)
            combined += "|";
        combined += alternatives[i];
    }
    return "(?:" + combined + ")";
}

// A `>`/`>>` redirect to a real file, excluding `>/dev/null` and `>&` (fd dups like `2>&1`).
function buildRedirectToFile(): string {
    const tokens = RegexTokens.getInstance();
    return matchNoneOf("<>&" + tokens.digit) + assertNoLookahead(">{1,2}" + tokens.whitespaceStar + "/dev/null") + ">{1,2}" + assertNoLookahead("&");
}

// A heredoc start: `<<` then a word char, so it still matches once quotes around the delimiter are stripped.
function buildHeredoc(): string {
    const tokens = RegexTokens.getInstance();
    return "<<" + tokens.whitespaceStar + tokens.wordChar + tokens.oneOrMore;
}

// `cp`/`mv`/`rm`/`mkdir`/`touch`/`chmod` as a command: at the start, or right after `&&`/`||`/`;`/`|`.
function buildFileCommand(): string {
    const tokens = RegexTokens.getInstance();
    const commandBoundaryOperators = matchAnyOf(tokens.startAnchor, "&&", "\\|\\|", ";", "\\|");
    const fileMutatingCommandNames = matchAnyOf("cp", "mv", "rm", "mkdir", "touch", "chmod");
    return commandBoundaryOperators + tokens.whitespaceStar + fileMutatingCommandNames + tokens.wordBoundary;
}

// A CLI `-o <path>` output flag that writes a file, excused right after `rg`/`grep` (their `-o` means something else).
function buildOutputFlag(): string {
    const tokens = RegexTokens.getInstance();
    const toolsWhoseOutputFlagIsNotAFile = matchAnyOf("rg", "grep", "ps", "ssh", "find", "git" + tokens.whitespacePlus + "ls-files");
    const sameCommandChars = matchNoneOf("|;&") + tokens.zeroOrMore;
    // `-o /dev/null` and `-o -` (stdout) write no file.
    const outputTargetIsNotAFile = assertNoLookahead(matchAnyOf("/dev/null", "-") + matchAnyOf(tokens.whitespace, "$"));
    const afterToolWhoseFlagIsNotAFile = assertNoLookbehind(tokens.wordBoundary + toolsWhoseOutputFlagIsNotAFile + tokens.wordBoundary + sameCommandChars);
    return afterToolWhoseFlagIsNotAFile + tokens.whitespace + "-o" + tokens.whitespacePlus + outputTargetIsNotAFile + tokens.nonWhitespace + tokens.oneOrMore;
}

// Blocks `sd` as a command and `sed -i`; `sd` after a single pipe is excused.
function buildSdOrSedInPlace(): string {
    const tokens = RegexTokens.getInstance();
    const sdCommandPosition = matchAnyOf(tokens.startAnchor, "&&", "\\|\\|", ";", "\\n", "\\(");
    return matchAnyOf(sdCommandPosition + tokens.whitespaceStar + "sd" + tokens.wordBoundary, tokens.wordBoundary + "sed" + tokens.whitespacePlus + "-i");
}

// `tee` writes its stdin to a file while piping it through. e.g. "echo hi | tee f.txt".
function buildTeeCommand(): string {
    const tokens = RegexTokens.getInstance();
    return tokens.wordBoundary + "tee" + tokens.wordBoundary;
}

function buildBashBlockPattern(): RegExp {
    return new RegExp(matchAnyOf(buildRedirectToFile(), buildHeredoc(), buildFileCommand(), buildOutputFlag(), buildSdOrSedInPlace(), buildTeeCommand()));
}

class BashBlockRegexes {
    private static instance: BashBlockRegexes | undefined;

    public readonly idleStateRedirect = />{1,2}\s*["']?\S*\/\.idleState\/[^\s"']*["']?/g;
    public readonly blockPattern = buildBashBlockPattern();

    private constructor() {}

    public static getInstance(): BashBlockRegexes {
        if (!BashBlockRegexes.instance)
            BashBlockRegexes.instance = new BashBlockRegexes();
        return BashBlockRegexes.instance;
    }
}

// isBashContentWrite now lives in ../shared/bashContentWrite.ts

export function isBashCommandBlocked(command: string): boolean {
    const regexes = BashBlockRegexes.getInstance();
    const commandWithoutIdleStateWrites = command.replace(regexes.idleStateRedirect, "");
    const strippedCommand = commandWithoutIdleStateWrites.replace(/'[^']*'|"[^"]*"/g, "");
    const isPatternBlocked = regexes.blockPattern.test(strippedCommand);
    const isSharedBashEdit = isBashContentWrite(commandWithoutIdleStateWrites);
    return isPatternBlocked || isSharedBashEdit;
}
