import { createHash } from "node:crypto";
import { basename, join } from "node:path";
import { buildSingleChatName } from "../../claude-tmux/individualSession/singleChat.ts";
import { wrapShellWord } from "../../claude-tmux/shared/chatSwap.ts";
import { formatShellWord } from "../../diagramWalker/formatShellWord.ts";
import { createRealDebtSessionSteps, type DebtSessionSteps } from "./debtSessionSteps.ts";

function getWalkerPath(): string {
    return join(import.meta.dirname, "..", "..", "diagramWalker", "walkDiagram.ts");
}

function getMainDiagramPath(): string {
    return join(import.meta.dirname, "..", "..", "diagramWalker", "diagrams", "debtRatchetRunHelpers.mmd");
}

function getClaudeTmuxPath(): string {
    return join(import.meta.dirname, "..", "..", "claude-tmux", "runClaudeTmux.ts");
}

export function validateHelperCount(helperCountInput: number | string): number {
    const helperCountText = String(helperCountInput).trim();
    const isWholeNumber = /^\d+$/.test(helperCountText);
    if (!isWholeNumber)
        throw new Error(`The helper count needs a whole number of 1 or more, but got "${helperCountText}"`);
    const helperCount = Number(helperCountText);
    if (helperCount < 1)
        throw new Error(`The helper count needs a whole number of 1 or more, but got "${helperCountText}"`);
    return helperCount;
}

// The short hash keeps two repos with the same folder name apart. tmux dislikes dots and colons in a name.
export function buildDebtSessionName(gitRoot: string): string {
    const folderName = basename(gitRoot).replaceAll(/[^A-Za-z0-9_-]/g, "-");
    const pathHasher = createHash("sha1");
    pathHasher.update(gitRoot);
    const pathHashHex = pathHasher.digest("hex");
    return `debt-${folderName}-${pathHashHex.slice(0, 6)}`;
}

export function buildClaudeTmuxCommand(sessionName: string, helperCount: number): string[] {
    return ["bun", getClaudeTmuxPath(),"--name", sessionName, "--model", "sonnet", "--numHelpers", String(helperCount)];
}

export function buildOverseerPrompt(sessionName: string, gitRoot: string, helperCount: number): string {
    const walkerWords = ["bun", `--cwd=${gitRoot}`, getWalkerPath(), "start", getMainDiagramPath(),sessionName, `repoFolder=${gitRoot}`, `helperCount=${helperCount}`];
    const shellWords: string[] = [];
    for (const walkerWord of walkerWords)
        shellWords.push(formatShellWord(walkerWord));
    return [
        "Start the walk now. Run this command:",
        shellWords.join(" "),
        "Then do what the walker prints.",
        `The helper chats are the other chats of the tmux session ${sessionName}. Find their names with ListAgents.`,
    ].join("\n");
}

// The start words of a debt pool run. Not in use yet: the diagram of getMainDiagramPath needs SendMessage and ListAgents.
export function buildRunChatEnvironmentWords(): string[] {
    const settingsPath = join(import.meta.dirname, "runChatSettings.json");
    return [
        "env",
        `CLAUDE_TMUX_CHAT_FLAGS=--strict-mcp-config --tools Bash,Read,Edit,Write,Skill --settings ${wrapShellWord(settingsPath)}`,
        "CLAUDE_TMUX_REPORTS=off",
        "CLAUDE_HOOKS_WALKER_INLINE_LIMIT=25000",
        "CLAUDE_CODE_DISABLE_CLAUDE_MDS=1",
        "CLAUDE_CODE_DISABLE_ADVISOR_TOOL=1",
    ];
}

// The log pane opens before the first walker call, because it empties the log.
function launchSessionWithLogPane(steps: DebtSessionSteps, sessionName: string, helperCount: number, gitRoot: string): void {
    steps.launchClaudeTmux(buildClaudeTmuxCommand(sessionName, helperCount), gitRoot);
    steps.openWalkerLogPane(sessionName, gitRoot);
}

function launchOverseerChat(steps: DebtSessionSteps, sessionName: string, helperCount: number, gitRoot: string): void {
    const overseerPane = steps.findOverseerPane(sessionName);
    const overseerChatName = buildSingleChatName(sessionName, 1);
    steps.waitForChatReady(overseerPane, overseerChatName);
    steps.sendTextToChat(overseerPane, overseerChatName, buildOverseerPrompt(sessionName, gitRoot, helperCount));
}

export function launchDebtSession(helperCountInput: number | string, steps: DebtSessionSteps): string {
    const helperCount = validateHelperCount(helperCountInput);
    const gitRoot = steps.findGitRoot();
    steps.validateWalkRepo(gitRoot);
    const sessionName = buildDebtSessionName(gitRoot);
    const isSessionTaken = steps.isSessionTaken(sessionName);
    if (isSessionTaken)
        throw new Error(`The tmux session ${sessionName} already exists`);
    launchSessionWithLogPane(steps, sessionName, helperCount, gitRoot);
    launchOverseerChat(steps, sessionName, helperCount, gitRoot);
    steps.spawnWatcher(sessionName, gitRoot);
    return sessionName;
}

function main(): void {
    const helperCountText = process.argv[2];
    const sessionName = launchDebtSession(helperCountText, createRealDebtSessionSteps(process.cwd()));
    console.log(sessionName);
}

if (import.meta.main)
    main();
