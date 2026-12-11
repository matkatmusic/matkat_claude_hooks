import { isAbsolute, join } from "node:path";
import { Marker, type CommandPart } from "./bashCommandParts.ts";
import { containsMatchingArgument } from "./bashWrittenArguments.ts";

// The folders that the redirect targets and the arguments start at. null: the reader cannot know the folder.
export interface PlacedPart extends CommandPart {
    shellFolder: string | null;
    argumentFolder: string | null;
}

interface FolderState {
    folder: string | null;
    previousFolder: string | null;
    blockDepth: number;
    // a cd after && may not run, so it holds only up to the end of its && chain
    isConditional: boolean;
}

// A word that starts with /, ~ or $HOME stays as it is.
export function joinFolderAndWord(folder: string, word: string): string {
    const isFixedPath = /^(\/|~|\$HOME)/.test(word);
    return isFixedPath ? word : join(folder, word);
}

export function readFolder(folder: string | null, path: string): string | null {
    const isUnreadable = /[`*?]|\$(?!HOME\b)/.test(path);
    if (isUnreadable)
        return null;
    const withHome = path.replace(/^(~|\$HOME)/, process.env.HOME as string);
    const isAbsolutePath = isAbsolute(withHome);
    if (isAbsolutePath)
        return withHome;
    return folder === null ? null : join(folder, withHome);
}

// A bare cd is unknown: a cd with a backtick result leaves no argument. pushd and popd are never a plain cd.
function updateFolder(state: FolderState, parts: CommandPart[], index: number): FolderState {
    const isPlain = isPlainCd(parts, index, state.blockDepth);
    if (!isPlain)
        return { ...state, folder: null, previousFolder: null };
    const previousName = parts[index - 1]?.programName ?? Marker.End;
    // a close paren is not in this list: (false) && cd x is conditional
    const startsFreshChain = [Marker.End, Marker.Background, Marker.Open] as string[];
    const isAfterAnd = !startsFreshChain.includes(previousName);
    const isConditional = state.isConditional || isAfterAnd;
    const target = parts[index].args.at(-1);
    if (target === "-")
        return { ...state, folder: state.previousFolder, previousFolder: state.folder, isConditional };
    const folder = target === undefined ? null : readFolder(state.folder, target);
    return { ...state, folder, previousFolder: state.folder, isConditional };
}

// A leading word that opens a block raises the depth, a word that closes one lowers it. After a 0 word, a block word can follow.
function countBlockChange(words: string[]): number {
    const depthsByKeyword = new Map([
        ["{", 1], ["if", 1], ["while", 1], ["until", 1], ["for", 1], ["case", 1], ["select", 1], ["function", 1],
        ["}", -1], ["fi", -1], ["done", -1], ["esac", -1], ["then", 0], ["do", 0], ["else", 0], ["elif", 0], ["!", 0],
    ]);
    let change = 0;
    for (const word of words) {
        const depth = depthsByKeyword.get(word);
        if (depth === undefined)
            break;
        change += depth;
    }
    return change;
}

// A cd is exact only as a plain command outside each block and pipe.
function isPlainCd(parts: CommandPart[], index: number, blockDepth: number): boolean {
    const words = parts[index].words;
    const startsWithWrapper = /^(builtin|command)$/.test(words[0]);
    const cdAt = startsWithWrapper ? 1 : 0;
    const isFirstWord = words[cdAt] === "cd";
    if (!isFirstWord)
        return false;
    if (blockDepth !== 0)
        return false;
    const isAfterPipe = parts[index - 1]?.programName === Marker.Pipe;
    if (isAfterPipe)
        return false;
    return parts[index + 1]?.programName !== Marker.Pipe;
}

// A subshell runs only if its chain got that far, so a ; inside it does not end that chain.
function openSubshell(state: FolderState, savedStates: FolderState[]): FolderState {
    savedStates.push(state);
    return { ...state, isConditional: false };
}

// Parens save and restore the state. A lone & puts a cd before it in another shell. ; or a line end closes a && chain.
function updateFolderState(state: FolderState, parts: CommandPart[], index: number, savedStates: FolderState[]): FolderState {
    const next = { ...state, blockDepth: state.blockDepth + countBlockChange(parts[index].words) };
    const unknown = { ...next, folder: null, previousFolder: null, isConditional: false };
    const name = parts[index].programName;
    if (name === Marker.Open)
        return openSubshell(next, savedStates);
    if (name === Marker.Close)
        return savedStates.pop() ?? next;
    if (name === Marker.Background)
        return next.folder === "" ? next : unknown;
    // a ; or line end inside a block does not end the chain
    if (name === Marker.End)
        return next.isConditional && next.blockDepth === 0 ? unknown : next;
    const isFolderChange = /^(cd|pushd|popd)$/.test(name);
    return isFolderChange ? updateFolder(next, parts, index) : next;
}

// Only -C moves the paths that git writes by name. Another git folder or work tree is not followed.
function readGitFolder(folder: string | null, option: string, value: string): string | null {
    if (option === "-C")
        return readFolder(folder, value);
    const isOtherTree = /^--(git-dir|work-tree)/.test(option);
    return isOtherTree ? null : folder;
}

function setPartFolders(part: CommandPart, shellFolder: string | null): PlacedPart {
    const leadingWords = part.words.slice(0, part.words.length - part.args.length);
    const isEnvFolder = containsMatchingArgument(leadingWords, /^(-C|--chdir)/);
    let argumentFolder = isEnvFolder ? null : shellFolder;
    let args = part.args;
    if (part.programName === "git") {
        const optionsWithValue = ["-C", "-c", "--git-dir", "--work-tree", "--namespace"];
        while (args[0]?.startsWith("-")) {
            argumentFolder = readGitFolder(argumentFolder, args[0], args[1] ?? "");
            args = args.slice(optionsWithValue.includes(args[0]) ? 2 : 1);
        }
    }
    return { ...part, args, shellFolder, argumentFolder };
}

// Follows cd through the parts.
export function listPlacedParts(parts: CommandPart[]): PlacedPart[] {
    const placed: PlacedPart[] = [];
    const savedStates: FolderState[] = [];
    let state: FolderState = { folder: "", previousFolder: null, blockDepth: 0, isConditional: false };
    for (let i = 0; i < parts.length; i++) {
        const isMarker = Object.values<string>(Marker).includes(parts[i].programName);
        if (!isMarker)
            placed.push(setPartFolders(parts[i], state.folder));
        state = updateFolderState(state, parts, i, savedStates);
    }
    return placed;
}
