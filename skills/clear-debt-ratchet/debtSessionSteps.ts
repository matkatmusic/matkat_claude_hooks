import { spawn, spawnSync } from "node:child_process";
import { join } from "node:path";
import { getGitRootOfWorkDirectory } from "../../claude-tmux/shared/chatSwap.ts";
import { waitForChatReady } from "../../claude-tmux/shared/chatPane.ts";
import { sendTextToChat } from "../../claude-tmux/shared/chatSend.ts";
import { isTmuxSessionNameTaken } from "../../claude-tmux/individualSession/singleChat.ts";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { executeDebtTmux } from "./debtTmux.ts";
import { openWalkerLogPane } from "./openWalkerLogPane.ts";
import { validateWalkRepo } from "../../diagramWalker/walkWorktree.ts";

export interface DebtSessionSteps {
    findGitRoot(): string;
    validateWalkRepo(gitRoot: string): void;
    isSessionTaken(sessionName: string): boolean;
    launchClaudeTmux(commandWords: string[], workFolder: string): void;
    openWalkerLogPane(sessionName: string, gitRoot: string): void;
    findOverseerPane(sessionName: string): string;
    waitForChatReady(pane: string, chatName: string): void;
    sendTextToChat(pane: string, chatName: string, text: string): void;
    spawnWatcher(sessionName: string, gitRoot: string): void;
}

export function readDialogWaitSeconds(): number {
    const values = getValues(readSettings(getDispatcherDirectory()), "claude-tmux");
    return Number(values["CLAUDE_HOOKS_CLAUDE_TMUX_DIALOG_WAIT_SECONDS"]);
}

// The first pane of a session is the pane of its first window: the overseer chat.
export function findOverseerPane(sessionName: string, socketPath?: string): string {
    const listPanesResult = executeDebtTmux(socketPath, ["list-panes", "-s", "-t", `=${sessionName}`, "-F", "#{pane_id}"]);
    if (listPanesResult.status !== 0)
        throw new Error(`tmux could not list the panes of ${sessionName}: ${listPanesResult.stderr.trim()}`);
    return listPanesResult.stdout.split("\n")[0];
}

export function buildWatcherCommand(sessionName: string, gitRoot: string): string[] {
    return ["bun", join(import.meta.dirname, "watchDebtSession.ts"), sessionName, gitRoot];
}

// claude-tmux attaches only when its output is a terminal: the output is piped here, so it does not attach.
function launchClaudeTmux(commandWords: string[], workFolder: string): void {
    const [program, ...programArguments] = commandWords;
    const launchResult = spawnSync(program, programArguments, { cwd: workFolder, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    if (launchResult.status !== 0)
        throw new Error(`claude-tmux failed: ${launchResult.stderr.trim()}`);
}

function spawnWatcher(sessionName: string, gitRoot: string): void {
    const [program, ...programArguments] = buildWatcherCommand(sessionName, gitRoot);
    const watcherProcess = spawn(program, programArguments, { detached: true, stdio: "ignore" });
    watcherProcess.unref();
}

function sendTextToChatWithDialogWait(pane: string, chatName: string, text: string): void {
    sendTextToChat(pane, chatName, text, readDialogWaitSeconds());
}

export function createRealDebtSessionSteps(workFolder: string): DebtSessionSteps {
    return {
        findGitRoot: () => getGitRootOfWorkDirectory(workFolder),
        validateWalkRepo,
        isSessionTaken: isTmuxSessionNameTaken,
        launchClaudeTmux,
        findOverseerPane: (sessionName) => findOverseerPane(sessionName),
        openWalkerLogPane,
        waitForChatReady,
        sendTextToChat: sendTextToChatWithDialogWait,
        spawnWatcher,
    };
}
