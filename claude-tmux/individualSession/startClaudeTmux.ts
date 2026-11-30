import { rmSync } from "node:fs";
import { DISPATCHER_DIR, getValues, readSettings } from "../../shared/settings.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmux_lib.ts";
// import { addSendMessageAllowRuleToProjectSettings, getGitRootOfWorkDirectory, wrapShellWord } from "../shared/chatSwap.ts";
import { addSendMessageAllowRuleToProjectSettings, getGitRootOfWorkDirectory } from "../shared/chatSwap.ts";
// import { buildSingleChatEnvironmentFlags, buildSingleChatName, buildSingleChatPaneCommand, parseSingleChatArguments } from "./singleChat.ts";
// import { buildSingleChatEnvironmentFlags, buildSingleChatName, buildSingleChatPaneCommand, isTmuxSessionNameTaken, parseSingleChatArguments } from "./singleChat.ts";
// import { buildSingleChatEnvironmentFlags, buildSingleChatName, buildSingleChatPaneCommand, isTmuxSessionNameTaken, parseSingleChatArguments, validateSwapPercentText } from "./singleChat.ts";
// import { buildSingleChatEnvironmentFlags, buildSingleChatName, buildSingleChatPaneCommand, isTmuxSessionNameTaken, openTrackerOfPane, parseSingleChatArguments, updateTrackerWithNextChatNumber, validateSwapPercentText } from "./singleChat.ts";
import { buildSingleChatEnvironmentFlags, buildSingleChatName, buildSingleChatPaneCommand, isTmuxSessionNameTaken, openTrackerOfPane, parseSingleChatArguments, removeSingleChatEnvironmentFromSession, updateTrackerWithNextChatNumber, validateSwapPercentText } from "./singleChat.ts";
import { startHelperChat } from "./tmuxHelper.ts";

const values = getValues(readSettings(DISPATCHER_DIR), "claude-tmux");
const singleChat = parseSingleChatArguments(process.argv.slice(2), values["CLAUDE_HOOKS_CLAUDE_TMUX_MODEL"]);
const workDirectory = process.cwd();
validateSwapPercentText(process.env.CLAUDE_TMUX_SWAP_PERCENT);

// const gitRootResult = tmux_lib.run(["git", "-C", workDirectory, "rev-parse", "--show-toplevel"], { capture_output: true, text: true, check: false });
// if (gitRootResult.returncode !== 0)
//   throw new Error("claude-tmux must start inside a git repository: the handoff file goes to the .idleState folder of the project root");
const projectRoot = getGitRootOfWorkDirectory(workDirectory);
// const hasSessionCode = tmux_lib.tmux_hasSession(singleChat.name);
// if (hasSessionCode === 0)
//   throw new Error(`a tmux session named ${singleChat.name} already exists`);
const isSessionNameTaken = isTmuxSessionNameTaken(singleChat.name);
if (isSessionNameTaken)
  throw new Error(`a tmux session named ${singleChat.name} already exists`);
addSendMessageAllowRuleToProjectSettings(projectRoot);

const firstChatName = buildSingleChatName(singleChat.name, 1);
// const environmentFlags = buildSingleChatEnvironmentFlags(singleChat.name, 1, singleChat.model, workDirectory);
const swapPercent = process.env.CLAUDE_TMUX_SWAP_PERCENT ?? "";
const environmentFlags = buildSingleChatEnvironmentFlags(singleChat.name, 1, singleChat.model, workDirectory, swapPercent);
const paneCommand = buildSingleChatPaneCommand(firstChatName, singleChat.model, "");
const newSessionCommand = ["tmux", "new-session", "-d", "-P", "-F", "#{pane_id}", "-s", singleChat.name, "-c", workDirectory, ...environmentFlags, paneCommand];
const newSessionResult = tmux_lib.run(newSessionCommand, { capture_output: true, text: true, check: true });
const firstPane = newSessionResult.stdout.trim();
removeSingleChatEnvironmentFromSession(firstPane, environmentFlags);
// const trackerPath = openTrackerOfPane(firstPane, gitRootResult.stdout.trim());
const trackerPath = openTrackerOfPane(firstPane, projectRoot);
// the first chat already has number 1; this writes 1 into the new tracker
updateTrackerWithNextChatNumber(trackerPath, singleChat.name, 0);
console.log(`Started ${firstChatName} in the tmux session ${singleChat.name}.`);

// startHelperChat names the helpers from CLAUDE_TMUX_NAME: a claude-tmux started inside another chat still has that chat's name
process.env.CLAUDE_TMUX_NAME = singleChat.name;
process.env.CLAUDE_TMUX_WORK_DIRECTORY = workDirectory;
const helperChatNames: string[] = [];
for (let helperIndex = 0; helperIndex < singleChat.helperCount; helperIndex++) {
  // const helperReadyText = startHelperChat(firstPane, { cwd: workDirectory, session_title: singleChat.name }, "");
  // const helperChatName = startHelperChat(firstPane, { cwd: workDirectory, session_title: singleChat.name }, "");
  const helperChatName = startHelperChat(firstPane, { cwd: workDirectory, session_title: singleChat.name }, "", firstChatName);
  helperChatNames.push(helperChatName);
  console.log(`${helperChatName} is ready.`);
}

// if (helperChatNames.length > 0) {
//   const noticeLogPath = `${DISPATCHER_DIR}/claude-tmux-helpers-notice.log`;
//   const noticeScriptPath = `${import.meta.dirname}/sendHelpersCreatedNotice.ts`;
//   const helperNameWords: string[] = [];
//   for (const helperChatName of helperChatNames)
//     helperNameWords.push(wrapShellWord(helperChatName));
//   const noticeCommand = `bun ${wrapShellWord(noticeScriptPath)} ${wrapShellWord(firstPane)} ${wrapShellWord(firstChatName)} ${helperNameWords.join(" ")} >>${wrapShellWord(noticeLogPath)} 2>&1`;
//   tmux_lib.run(["tmux", "run-shell", "-b", noticeCommand], { capture_output: true, text: true, check: true });
// }

if (process.stdout.isTTY) {
  const isInsideTmux = process.env.TMUX !== undefined;
  if (isInsideTmux) {
    const switchResult = tmux_lib.run(["tmux", "switch-client", "-t", firstPane], { check: false });
    process.exit(switchResult.returncode);
  }
  const attachResult = tmux_lib.run(["tmux", "attach-session", "-t", firstPane], { check: false });
  // process.exit(attachResult.returncode);
  const isSessionGone = !isTmuxSessionNameTaken(singleChat.name);
  // the global session-closed hook removes the file too; force skips a file it removed first
  if (isSessionGone)
    rmSync(trackerPath, { force: true });
  process.exit(attachResult.returncode);
}
