import { rmSync } from "node:fs";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { addSendMessageAllowRuleToProjectSettings, getGitRootOfWorkDirectory } from "../shared/chatSwap.ts";
import { buildSingleChatEnvironmentFlags, buildSingleChatName, buildSingleChatPaneCommand, isTmuxSessionNameTaken, parseSingleChatArguments, removeSingleChatEnvironmentFromSession, validateSwapPercentText } from "./singleChat.ts";
import { openTrackerOfPane, updateTrackerWithNextChatNumber } from "./singleChatTracker.ts";
import { launchHelperChat } from "./tmuxHelper.ts";

type SingleChatArguments = ReturnType<typeof parseSingleChatArguments>;

function initProjectForSingleChat(singleChat: SingleChatArguments, workDirectory: string): string {
    validateSwapPercentText(process.env.CLAUDE_TMUX_SWAP_PERCENT);
    const projectRoot = getGitRootOfWorkDirectory(workDirectory);
    const isSessionNameTaken = isTmuxSessionNameTaken(singleChat.name);
    if (isSessionNameTaken)
        throw new Error(`a tmux session named ${singleChat.name} already exists`);
    addSendMessageAllowRuleToProjectSettings(projectRoot);
    return projectRoot;
}

function createFirstChatSession(singleChat: SingleChatArguments, workDirectory: string): { firstChatName: string; firstPane: string } {
    const firstChatName = buildSingleChatName(singleChat.name, 1);
    const swapPercent = process.env.CLAUDE_TMUX_SWAP_PERCENT ?? "";
    const environmentFlags = buildSingleChatEnvironmentFlags(singleChat.name, 1, singleChat.model, workDirectory, swapPercent);
    const paneCommand = buildSingleChatPaneCommand(firstChatName, singleChat.model, "");
    const newSessionCommand = ["tmux", "new-session", "-d", "-P", "-F", "#{pane_id}", "-s", singleChat.name, "-c", workDirectory, ...environmentFlags, paneCommand];
    const newSessionResult = tmux_lib.run(newSessionCommand, { capture_output: true, text: true, check: true });
    const firstPane = newSessionResult.stdout.trim();
    removeSingleChatEnvironmentFromSession(firstPane, environmentFlags);
    return { firstChatName, firstPane };
}

function writeFirstChatTracker(firstPane: string, projectRoot: string, sessionName: string): string {
    const trackerPath = openTrackerOfPane(firstPane, projectRoot);
    // the first chat already has number 1; this writes 1 into the new tracker
    updateTrackerWithNextChatNumber(trackerPath, sessionName, 0);
    return trackerPath;
}

function launchHelperChats(singleChat: SingleChatArguments, workDirectory: string, firstPane: string, firstChatName: string): void {
    // launchHelperChat names the helpers from CLAUDE_TMUX_NAME: a claude-tmux started inside another chat still has that chat's name
    process.env.CLAUDE_TMUX_NAME = singleChat.name;
    process.env.CLAUDE_TMUX_WORK_DIRECTORY = workDirectory;
    const helperChatNames: string[] = [];
    for (let helperIndex = 0; helperIndex < singleChat.helperCount; helperIndex++) {
        const helperChatName = launchHelperChat(firstPane, { cwd: workDirectory, session_title: singleChat.name }, "", firstChatName);
        helperChatNames.push(helperChatName);
        console.log(`${helperChatName} is ready.`);
    }
}

function attachToFirstChat(singleChat: SingleChatArguments, firstPane: string, trackerPath: string): void {
    const isInsideTmux = process.env.TMUX !== undefined;
    if (isInsideTmux) {
        const switchResult = tmux_lib.run(["tmux", "switch-client", "-t", firstPane], { check: false });
        process.exit(switchResult.returncode);
    }
    const attachResult = tmux_lib.run(["tmux", "attach-session", "-t", firstPane], { check: false });
    const isSessionGone = !isTmuxSessionNameTaken(singleChat.name);
    // the global session-closed hook removes the file too; force skips a file it removed first
    if (isSessionGone)
        rmSync(trackerPath, { force: true });
    process.exit(attachResult.returncode);
}

export function main(): void {
    const values = getValues(readSettings(getDispatcherDirectory()), "claude-tmux");
    const singleChat = parseSingleChatArguments(process.argv.slice(2), values["CLAUDE_HOOKS_CLAUDE_TMUX_MODEL"]);
    const workDirectory = process.cwd();
    const projectRoot = initProjectForSingleChat(singleChat, workDirectory);
    const { firstChatName, firstPane } = createFirstChatSession(singleChat, workDirectory);
    const trackerPath = writeFirstChatTracker(firstPane, projectRoot, singleChat.name);
    console.log(`Started ${firstChatName} in the tmux session ${singleChat.name}.`);
    launchHelperChats(singleChat, workDirectory, firstPane, firstChatName);
    if (process.stdout.isTTY)
        attachToFirstChat(singleChat, firstPane, trackerPath);
}

if (import.meta.main) {
    main();
}
