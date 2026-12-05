import { test } from "node:test";
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
// import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const {
  listHandoffFilesInDirectories,
  writeHandoffDoneMarker,
  removeHandoffDoneMarker,
  buildHandoffFilePath,
  listHandoffFiles,
  buildHandoffPathMarkerPath,
  writeHandoffPathMarker,
  removeHandoffPathMarker,
  writeSwapFailedMarker,
  isChatIdle,
  addSendMessageAllowRuleToProjectSettings,
} = await import("./chatSwap.ts");
const { removeDimText, isInputBoxEmpty } = await import("./chatScreen.ts");

const SESSION_ID = "abcdefgh-0000";

// Functions that reach tmux_lib.run or tmux_lib.sleep need Bun, so each one runs in a child process.
function runInBun(code: string) {
  return spawnSync("bun", ["-e", code], { encoding: "utf8", env: { ...process.env, BUN_JSC_useTailCalls: "0" }, cwd: join(import.meta.dirname, "..") });
}

function makeTemporaryFolder(): string {
  return mkdtempSync(join(tmpdir(), "claude-tmux-shared-"));
}

function startPane(t: TestContext, caseName: string, command: string[]): { pane: string; sessionName: string } {
  const sessionName = `chatSwap-test-${process.pid}-${caseName}`;
  const newSession = spawnSync("tmux", ["new-session", "-d", "-P", "-F", "#{pane_id}", "-s", sessionName, ...command], { encoding: "utf8" });
  assert.equal(newSession.status, 0, newSession.stderr);
  t.after(() => {
    spawnSync("tmux", ["kill-session", "-t", `=${sessionName}`]);
  });
  spawnSync("sleep", ["0.5"]);
  return { pane: newSession.stdout.trim(), sessionName };
}

function addBackgroundWindow(sessionName: string, command: string[]): string {
  const newWindow = spawnSync("tmux", ["new-window", "-d", "-P", "-F", "#{pane_id}", "-t", `=${sessionName}:`, ...command], { encoding: "utf8" });
  assert.equal(newWindow.status, 0, newWindow.stderr);
  return newWindow.stdout.trim();
}

function listAllPaneIds(): string[] {
  const paneList = spawnSync("tmux", ["list-panes", "-a", "-F", "#{pane_id}"], { encoding: "utf8" });
  assert.equal(paneList.status, 0, paneList.stderr);
  return paneList.stdout.split("\n");
}

const fakeChatProgram = `
const fs = require("node:fs");
const [receivedFile, delayText, handoffFilePath] = process.argv.slice(2);
process.stdin.setRawMode(true);
process.stdout.write("\\x1b[?2004h❯ ");
let received = "";
fs.writeFileSync(receivedFile, received);
process.stdin.on("data", (chunk) => {
  const text = chunk.toString();
  received += text;
  fs.writeFileSync(receivedFile, received);
  if (text === "\\r") {
    fs.writeFileSync(handoffFilePath, "{}");
    process.stdout.write("\\r\\x1b[2K❯ ");
    return;
  }
  if (received.endsWith("\\x1b[201~"))
    setTimeout(() => process.stdout.write("\\r\\x1b[2K❯ [Pasted text #1 +59 lines]"), Number(delayText));
});
`;

function startFakeHandoffChat(t: TestContext, handoffFilePath: string): { pane: string; receivedFile: string } {
  // The fake chat shows the pasted text in its input box at once, and writes handoffFilePath when it gets Enter.
  const testFolder = makeTemporaryFolder();
  const receivedFile = join(testFolder, "received.txt");
  const programFile = join(testFolder, "fakeChat.cjs");
  writeFileSync(programFile, fakeChatProgram);
  const { pane } = startPane(t, "handoff", ["node", programFile, receivedFile, "0", handoffFilePath]);
  for (let waited = 0; waited < 50 && !existsSync(receivedFile); waited++)
    spawnSync("sleep", ["0.1"]);
  assert.equal(existsSync(receivedFile), true);
  spawnSync("sleep", ["0.5"]);
  return { pane, receivedFile };
}

const fakeTwoLineInputChatProgram = `
const fs = require("node:fs");
const [receivedFile] = process.argv.slice(2);
process.stdin.setRawMode(true);
const inputLines = ["hello", "world"];
let received = "";
fs.writeFileSync(receivedFile, received);
function redrawScreen() {
  const screenLines = inputLines.map((line, index) => (index === 0 ? "❯ " : "  ") + line);
  process.stdout.write("\\x1b[2J\\x1b[H" + screenLines.join("\\r\\n"));
}
redrawScreen();
process.stdin.on("data", (chunk) => {
  const text = chunk.toString();
  received += text;
  fs.writeFileSync(receivedFile, received);
  // if (text === "\\x15") {
  //   if (inputLines[inputLines.length - 1] !== "")
  //     inputLines[inputLines.length - 1] = "";
  //   else if (inputLines.length > 1)
  //     inputLines.pop();
  //   redrawScreen();
  // }
  for (const character of text) {
    if (character === "\\x15") {
      if (inputLines[inputLines.length - 1] !== "")
        inputLines[inputLines.length - 1] = "";
      else if (inputLines.length > 1)
        inputLines.pop();
    }
  }
  redrawScreen();
});
`;

const fakeBusyThenIdleChatProgram = `
const fs = require("node:fs");
const [startedFile] = process.argv.slice(2);
process.stdin.setRawMode(true);
process.stdin.resume();
process.stdout.write("\\x1b[2J\\x1b[H✻ Working… (1s)\\r\\n❯ ");
fs.writeFileSync(startedFile, "");
setTimeout(() => process.stdout.write("\\x1b[2J\\x1b[H❯ "), 3000);
`;

test("test_listHandoffFilesInDirectories_returns_the_files_of_the_session_from_each_folder", () => {
  // Scenario: the files of the session are listed from every folder, first folder first. Files of other sessions are left out.
  // Step 1: make two folders. Each holds a file of session abcdefgh and a file of another session.
  const firstFolder = makeTemporaryFolder();
  const secondFolder = makeTemporaryFolder();
  for (const folder of [firstFolder, secondFolder]) {
    writeFileSync(`${folder}/2026-01-01-0000-abcdefgh.json`, "{}");
    writeFileSync(`${folder}/2026-01-01-0000-zzzzzzzz.json`, "{}");
  }
  // Step 2: list the files of session abcdefgh-0000 from both folders.
  const handoffFiles = listHandoffFilesInDirectories([firstFolder, secondFolder], SESSION_ID);
  // Step 3: the result is the two abcdefgh paths, first folder first.
  assert.deepEqual(handoffFiles, [`${firstFolder}/2026-01-01-0000-abcdefgh.json`, `${secondFolder}/2026-01-01-0000-abcdefgh.json`]);
});

test("test_listHandoffFilesInDirectories_skips_a_missing_folder", () => {
  // Scenario: a folder that does not exist gives no files and no error.
  // Step 1: make one real folder with one file of the session, and name one folder that does not exist.
  const realFolder = makeTemporaryFolder();
  writeFileSync(`${realFolder}/2026-01-01-0000-abcdefgh.json`, "{}");
  const missingFolder = join(makeTemporaryFolder(), "missing");
  // Step 2: list the files from both folders.
  const handoffFiles = listHandoffFilesInDirectories([missingFolder, realFolder], SESSION_ID);
  // Step 3: the result is the file of the real folder only.
  assert.deepEqual(handoffFiles, [`${realFolder}/2026-01-01-0000-abcdefgh.json`]);
});

test("test_waitForNewHandoffFile_returns_the_file_that_is_not_in_the_first_list", () => {
  // Scenario: the wait returns the one file that is new.
  // Step 1: make a folder with an old file and a new file. The first list holds only the old file.
  const idleFolder = makeTemporaryFolder();
  const oldFile = `${idleFolder}/2026-01-01-0000-abcdefgh.json`;
  const newFile = `${idleFolder}/2026-01-02-0000-abcdefgh.json`;
  writeFileSync(oldFile, "{}");
  writeFileSync(newFile, "{}");
  // Step 2: wait for a new file in a child process.
  const code = `import { waitForNewHandoffFile } from "./shared/chatSwap.ts"; console.log(JSON.stringify(waitForNewHandoffFile([${JSON.stringify(idleFolder)}], ${JSON.stringify(SESSION_ID)}, [${JSON.stringify(oldFile)}], "test chat", 30)));`;
  const wait = runInBun(code);
  // Step 3: the call succeeds and the result is the new path.
  assert.equal(wait.status, 0, wait.stderr);
  assert.equal(JSON.parse(wait.stdout.trim()), newFile);
});

test("test_waitForNewHandoffFile_throws_when_no_new_file_appears_in_time", () => {
  // Scenario: no new file appears, and the wait is 0 seconds.
  // Step 1: make a folder with one file. The first list holds that file.
  const idleFolder = makeTemporaryFolder();
  const onlyFile = `${idleFolder}/2026-01-01-0000-abcdefgh.json`;
  writeFileSync(onlyFile, "{}");
  // Step 2: wait for a new file with a wait of 0 seconds, in a child process.
  const code = `import { waitForNewHandoffFile } from "./shared/chatSwap.ts"; waitForNewHandoffFile([${JSON.stringify(idleFolder)}], ${JSON.stringify(SESSION_ID)}, [${JSON.stringify(onlyFile)}], "test chat", 0);`;
  const wait = runInBun(code);
  // Step 3: the call fails with the error that names the missing handoff file.
  assert.notEqual(wait.status, 0);
  assert.match(wait.stderr, /did not write a handoff file/);
});

test("test_sendHandoffCommandAndWaitForFile_returns_the_file_that_the_chat_writes_after_the_command", (t) => {
  // Scenario: the command goes to the chat, and the chat writes a handoff file after it gets Enter.
  // Step 1: make an empty idle folder, and start a fake chat that writes the handoff file when it gets Enter.
  const idleFolder = makeTemporaryFolder();
  const handoffFilePath = `${idleFolder}/2026-01-01-0000-abcdefgh.json`;
  const { pane, receivedFile } = startFakeHandoffChat(t, handoffFilePath);
  // Step 2: send the handoff command in a child process.
  const code = `import { sendHandoffCommandAndWaitForFile } from "./shared/chatSwap.ts"; console.log(JSON.stringify(sendHandoffCommandAndWaitForFile(${JSON.stringify(pane)}, "test chat", "/handoff-state", [${JSON.stringify(idleFolder)}], ${JSON.stringify(SESSION_ID)}, 1, 30)));`;
  const send = runInBun(code);
  // Step 3: the call succeeds and the result is the path that the chat wrote.
  assert.equal(send.status, 0, send.stderr);
  assert.equal(JSON.parse(send.stdout.trim()), handoffFilePath);
  // Step 4: the chat received the command.
  assert.ok(readFileSync(receivedFile, "utf8").includes("/handoff-state"));
});

const fakeAfterHandoffChatProgram = `
const fs = require("node:fs");
const [receivedFile, handoffFilePath, afterHandoff] = process.argv.slice(2);
process.stdin.setRawMode(true);
process.stdout.write("\\x1b[?2004h❯ ");
const busyFooter = "  auto mode on · esc to interrupt";
const idleFooter = "  auto mode on";
let received = "";
let isHandoffSent = false;
fs.writeFileSync(receivedFile, received);
function redrawScreen(boxText, footer) {
  process.stdout.write("\\x1b[2J\\x1b[H❯ " + boxText + "\\r\\n──────────\\r\\n" + footer);
}
process.stdin.on("data", (chunk) => {
  const text = chunk.toString();
  received += text;
  fs.writeFileSync(receivedFile, received);
  if (isHandoffSent) {
    if (text.includes("\\x15"))
      redrawScreen("", idleFooter);
    return;
  }
  if (text === "\\r") {
    isHandoffSent = true;
    fs.writeFileSync(handoffFilePath, "{}");
    if (afterHandoff === "idle")
      redrawScreen("", idleFooter);
    if (afterHandoff === "unsentText")
      redrawScreen("unsent words", idleFooter);
    if (afterHandoff === "busyForever")
      redrawScreen("", busyFooter);
    if (afterHandoff === "busyThenIdle") {
      redrawScreen("", busyFooter);
      setTimeout(() => {
        fs.writeFileSync(receivedFile + ".finished", "");
        redrawScreen("", idleFooter);
      }, 12000);
    }
    return;
  }
  if (received.endsWith("\\x1b[201~"))
    process.stdout.write("\\r\\x1b[2K❯ [Pasted text #1 +59 lines]");
});
`;

function sendHandoffCommandToFakeChat(t: TestContext, afterHandoff: string, handoffWaitSeconds: number) {
  const testFolder = makeTemporaryFolder();
  const receivedFile = join(testFolder, "received.txt");
  const programFile = join(testFolder, "fakeAfterHandoffChat.cjs");
  const handoffFilePath = `${testFolder}/2026-01-01-0000-abcdefgh.json`;
  writeFileSync(programFile, fakeAfterHandoffChatProgram);
  const { pane } = startPane(t, afterHandoff, ["node", programFile, receivedFile, handoffFilePath, afterHandoff]);
  for (let waited = 0; waited < 50 && !existsSync(receivedFile); waited++)
    spawnSync("sleep", ["0.1"]);
  assert.equal(existsSync(receivedFile), true);
  const code = `import { sendHandoffCommandAndWaitForFile } from "./shared/chatSwap.ts"; console.log(JSON.stringify(sendHandoffCommandAndWaitForFile(${JSON.stringify(pane)}, "test chat", "/handoff-state", [${JSON.stringify(testFolder)}], ${JSON.stringify(SESSION_ID)}, 1, ${handoffWaitSeconds})));`;
  const send = runInBun(code);
  return { send, pane, receivedFile, handoffFilePath };
}

test("test_sendHandoffCommandAndWaitForFile_does_not_return_while_the_chat_is_busy", (t) => {
  // Scenario: the chat writes the file and stays busy for 12 seconds.
  // Step 1: send the command to that fake chat.
  const { send, receivedFile } = sendHandoffCommandToFakeChat(t, "busyThenIdle", 60);
  // Step 2: the call succeeds, and the chat finished its work before the call returned.
  assert.equal(send.status, 0, send.stderr);
  assert.equal(existsSync(`${receivedFile}.finished`), true);
});

test("test_sendHandoffCommandAndWaitForFile_erases_unsent_text_and_returns", (t) => {
  // Scenario: unsent text is in the input box when the file appears.
  // Step 1: send the command to that fake chat.
  const { send, pane, handoffFilePath } = sendHandoffCommandToFakeChat(t, "unsentText", 30);
  // Step 2: the call returns the path.
  assert.equal(send.status, 0, send.stderr);
  assert.equal(JSON.parse(send.stdout.trim()), handoffFilePath);
  // Step 3: the screen of the chat no longer shows the unsent text.
  const screen = spawnSync("tmux", ["capture-pane", "-p", "-t", pane], { encoding: "utf8" }).stdout;
  assert.equal(screen.includes("unsent words"), false);
});

test("test_sendHandoffCommandAndWaitForFile_throws_when_the_chat_stays_busy", (t) => {
  // Scenario: the chat writes the file and never becomes idle.
  // Step 1: send the command with a wait time of 3 seconds.
  const { send } = sendHandoffCommandToFakeChat(t, "busyForever", 3);
  // Step 2: the call fails with the is not idle error.
  assert.notEqual(send.status, 0);
  assert.match(send.stderr, /is not idle/);
});

test("test_sendHandoffCommandAndWaitForFile_sends_no_extra_keys_to_an_idle_chat", (t) => {
  // Scenario: the chat is idle with an empty box when the file appears.
  // Step 1: send the command to that fake chat.
  const { send, receivedFile } = sendHandoffCommandToFakeChat(t, "idle", 30);
  // Step 2: the call succeeds, and the chat got no Ctrl-E and no Ctrl-U.
  assert.equal(send.status, 0, send.stderr);
  const received = readFileSync(receivedFile, "utf8");
  assert.equal(received.includes("\x05"), false);
  assert.equal(received.includes("\x15"), false);
});

test("test_writeHandoffDoneMarker_creates_the_marker_file_of_the_session", () => {
  // Scenario: the marker file of the session exists after the call.
  // Step 1: make an empty dispatcher folder.
  const dispatcherFolder = makeTemporaryFolder();
  // Step 2: write the marker of session sess-1.
  writeHandoffDoneMarker(dispatcherFolder, "sess-1");
  // Step 3: the marker file exists.
  assert.equal(existsSync(`${dispatcherFolder}/handoff-done/sess-1`), true);
});

test("test_removeHandoffDoneMarker_removes_the_marker_file_of_the_session", () => {
  // Scenario: the marker file is gone after the call.
  // Step 1: write the marker of session sess-1.
  const dispatcherFolder = makeTemporaryFolder();
  writeHandoffDoneMarker(dispatcherFolder, "sess-1");
  assert.equal(existsSync(`${dispatcherFolder}/handoff-done/sess-1`), true);
  // Step 2: remove the marker.
  removeHandoffDoneMarker(dispatcherFolder, "sess-1");
  // Step 3: the marker file is gone.
  assert.equal(existsSync(`${dispatcherFolder}/handoff-done/sess-1`), false);
});

test("test_removeHandoffDoneMarker_throws_when_the_marker_is_missing", () => {
  // Scenario: removing a marker that does not exist is an error.
  // Step 1: make an empty dispatcher folder with a handoff-done folder and no marker.
  const dispatcherFolder = makeTemporaryFolder();
  mkdirSync(`${dispatcherFolder}/handoff-done`);
  // Step 2 and 3: remove the marker. The call throws.
  assert.throws(() => removeHandoffDoneMarker(dispatcherFolder, "sess-1"));
});

test("test_buildHandoffFilePath_gives_the_folder_the_local_stamp_and_the_first_8_characters_of_the_session_id", () => {
  // Scenario: the handoff file path holds the folder, the local time stamp, and the short session id.
  // Step 1: pick the local time 2026-11-18 09:07.
  const now = new Date(2026, 10, 18, 9, 7);
  // Step 2: build the handoff file path for session abcdefgh-0000.
  const handoffFilePath = buildHandoffFilePath("/idle", SESSION_ID, now);
  // Step 3: the path has the folder, the zero padded stamp, and the first 8 characters of the session id.
  assert.equal(handoffFilePath, "/idle/2026-11-18-0907-abcdefgh.json");
});

test("test_buildHandoffFilePath_path_is_found_by_listHandoffFiles", () => {
  // Scenario: a file at the built path is listed for the session.
  // Step 1: build a handoff file path in an empty idle folder.
  const idleFolder = makeTemporaryFolder();
  const handoffFilePath = buildHandoffFilePath(idleFolder, SESSION_ID, new Date(2026, 10, 18, 9, 7));
  // Step 2: make the file.
  writeFileSync(handoffFilePath, "{}");
  // Step 3: list the files of the session.
  const handoffFiles = listHandoffFiles(idleFolder, SESSION_ID);
  // Step 4: the built path is the only file in the list.
  assert.deepEqual(handoffFiles, [handoffFilePath]);
});

test("test_buildHandoffPathMarkerPath_gives_the_handoff_path_folder_and_the_session_id", () => {
  // Scenario: the marker path is in the handoff-path folder of the dispatcher folder.
  // Step 1 and 2: build the marker path for session sess-1.
  const markerPath = buildHandoffPathMarkerPath("/dispatcher", "sess-1");
  // Step 3: the path is the dispatcher folder, handoff-path, and the session id.
  assert.equal(markerPath, "/dispatcher/handoff-path/sess-1");
});

test("test_writeHandoffPathMarker_writes_the_handoff_file_path_as_the_whole_content", () => {
  // Scenario: the marker file holds the handoff file path and nothing else.
  // Step 1: make an empty dispatcher folder.
  const dispatcherFolder = makeTemporaryFolder();
  // Step 2: write the marker of session sess-1 with a handoff file path.
  writeHandoffPathMarker(dispatcherFolder, "sess-1", "/idle/2026-11-18-0907-abcdefgh.json");
  // Step 3: the marker content is exactly the handoff file path, with no line break.
  assert.equal(readFileSync(`${dispatcherFolder}/handoff-path/sess-1`, "utf8"), "/idle/2026-11-18-0907-abcdefgh.json");
});

test("test_removeHandoffPathMarker_removes_the_marker_file", () => {
  // Scenario: the marker file is gone after the call.
  // Step 1: write the marker of session sess-1.
  const dispatcherFolder = makeTemporaryFolder();
  writeHandoffPathMarker(dispatcherFolder, "sess-1", "/idle/handoff.json");
  assert.equal(existsSync(`${dispatcherFolder}/handoff-path/sess-1`), true);
  // Step 2: remove the marker.
  removeHandoffPathMarker(dispatcherFolder, "sess-1");
  // Step 3: the marker file is gone.
  assert.equal(existsSync(`${dispatcherFolder}/handoff-path/sess-1`), false);
});

test("test_removeHandoffPathMarker_does_not_throw_when_the_marker_is_missing", () => {
  // Scenario: removing a marker that does not exist is not an error.
  // Step 1: make an empty dispatcher folder with no marker.
  const dispatcherFolder = makeTemporaryFolder();
  // Step 2 and 3: remove the marker. The call does not throw.
  assert.doesNotThrow(() => removeHandoffPathMarker(dispatcherFolder, "sess-1"));
});

test("test_writeSwapFailedMarker_creates_the_marker_file_of_the_session", () => {
  // Scenario: the swap-failed marker file of the session exists after the call.
  // Step 1: make an empty dispatcher folder.
  const dispatcherFolder = makeTemporaryFolder();
  // Step 2: write the swap-failed marker of session sess-1.
  writeSwapFailedMarker(dispatcherFolder, "sess-1");
  // Step 3: the marker file exists.
  assert.equal(existsSync(`${dispatcherFolder}/swap-failed/sess-1`), true);
});

test("test_isChatIdle_true_for_a_screen_with_an_empty_input_box", () => {
  // Scenario: a finished chat with an empty input box is idle.
  // Step 1 and 2: give the screen to isChatIdle.
  const isIdle = isChatIdle("✻ Worked for 2m 3s\n\n❯ \n");
  // Step 3: the answer is true.
  assert.equal(isIdle, true);
});

test("test_isChatIdle_false_for_a_busy_screen", () => {
  // Scenario: a chat that shows the busy line is not idle.
  // Step 1 and 2: give the screen to isChatIdle.
  const isIdle = isChatIdle("✻ Thinking… (12s · esc to interrupt)\n❯ \n");
  // Step 3: the answer is false.
  assert.equal(isIdle, false);
});

test("test_isChatIdle_false_when_the_input_box_holds_text", () => {
  // Scenario: a chat with text in its input box is not idle.
  // Step 1 and 2: give the screen to isChatIdle.
  const isIdle = isChatIdle("❯ fix the bug\n");
  // Step 3: the answer is false.
  assert.equal(isIdle, false);
});

test("test_waitForIdleChat_returns_for_an_idle_pane", (t) => {
  // Scenario: a pane that shows an empty input box is idle at once.
  // Step 1: start a pane that prints an empty input box and then waits.
  const { pane } = startPane(t, "idle", ["sh", "-c", "printf '❯ \\n'; sleep 60"]);
  // Step 2: wait for idle with 5 seconds, in a child process.
  const code = `import { waitForIdleChat } from "./shared/chatSwap.ts"; waitForIdleChat(${JSON.stringify(pane)}, "test chat", 5);`;
  const wait = runInBun(code);
  // Step 3: the call returns without an error.
  assert.equal(wait.status, 0, wait.stderr);
});

test("test_waitForIdleChat_throws_when_the_input_box_holds_text_after_the_wait", (t) => {
  // Scenario: a pane whose input box holds text never gets idle.
  // Step 1: start a pane that prints an input box with text and then waits.
  const { pane } = startPane(t, "holdsText", ["sh", "-c", "printf '❯ hello\\n'; sleep 60"]);
  // Step 2: wait for idle with 1 second, in a child process.
  const code = `import { waitForIdleChat } from "./shared/chatSwap.ts"; waitForIdleChat(${JSON.stringify(pane)}, "test chat", 1);`;
  const wait = runInBun(code);
  // Step 3: the call fails with the not idle error.
  assert.notEqual(wait.status, 0);
  assert.match(wait.stderr, /is not idle/);
});

test("test_removeDimText_makes_an_input_box_with_only_a_dim_suggestion_empty", () => {
  // Scenario: a grey suggestion after the prompt is not typed text.
  // Step 1: build the prompt line of a real stuck pane: a dim suggestion after the prompt.
  const promptLine = "\x1b[39m❯ \x1b[2mit still crashes: <paste error>\x1b[0m";
  // Step 2: remove the dim text.
  const screen = removeDimText(promptLine);
  // Step 3: the input box counts as empty.
  assert.equal(isInputBoxEmpty(screen), true);
});

test("test_removeDimText_keeps_typed_text_in_an_input_box", () => {
  // Scenario: text that a person types is not dim, so the box is not empty.
  // Step 1: build a prompt line with normal text after the prompt.
  const promptLine = "\x1b[39m❯ fix the bug\x1b[0m";
  // Step 2: remove the dim text.
  const screen = removeDimText(promptLine);
  // Step 3: the input box does not count as empty.
  assert.equal(isInputBoxEmpty(screen), false);
});

test("test_removeDimText_keeps_normal_text_after_a_dim_run", () => {
  // Scenario: normal text after the end code of a dim run stays.
  // Step 1: build a line with a dim run, its end code, and then normal text.
  const line = "\x1b[2mgrey words\x1b[0m normal words";
  // Step 2: remove the dim text.
  const screen = removeDimText(line);
  // Step 3: only the normal text is left.
  assert.equal(screen, " normal words");
});

test("test_removeDimText_leaves_no_escape_sequences", () => {
  // Scenario: the result is plain text.
  // Step 1: build a line with colour codes, a dim run, and a bold code.
  const line = "\x1b[38;5;81mfunction\x1b[39m \x1b[2m56\x1b[0m \x1b[1m\x1b[32mdone\x1b[0m";
  // Step 2: remove the dim text.
  const screen = removeDimText(line);
  // Step 3: no escape character is left.
  assert.equal(screen.includes("\x1b"), false);
});

test("test_waitForIdleChat_returns_for_a_pane_that_shows_only_a_dim_suggestion", (t) => {
  // Scenario: a pane whose prompt line shows only a dim suggestion is idle.
  // Step 1: start a pane that prints the real stuck prompt line (dim suggestion) and then waits.
  const { pane } = startPane(t, "dimSuggestion", ["sh", "-c", "printf '\\033[39m❯\\302\\240\\033[2mit still crashes: <paste error>\\033[0m\\n'; sleep 60"]);
  // Step 2: wait for idle with 5 seconds, in a child process.
  const code = `import { waitForIdleChat } from "./shared/chatSwap.ts"; waitForIdleChat(${JSON.stringify(pane)}, "test chat", 5);`;
  const wait = runInBun(code);
  // Step 3: the call returns without an error.
  assert.equal(wait.status, 0, wait.stderr);
});

test("test_closePaneIfOpen_closes_an_open_pane", (t) => {
  // Scenario: an open pane is closed.
  // Step 1: start a session with a first window, and add a second window with the pane to close.
  const { pane: keepPane, sessionName } = startPane(t, "closeOpen", ["sleep", "60"]);
  const paneToClose = addBackgroundWindow(sessionName, ["sleep", "60"]);
  assert.ok(listAllPaneIds().includes(paneToClose));
  // Step 2: close the pane in a child process.
  const code = `import { closePaneIfOpen } from "./shared/chatSwap.ts"; closePaneIfOpen(${JSON.stringify(paneToClose)});`;
  const close = runInBun(code);
  assert.equal(close.status, 0, close.stderr);
  // Step 3: the pane is gone, and the other pane is still open.
  const paneIdsAfter = listAllPaneIds();
  assert.equal(paneIdsAfter.includes(paneToClose), false);
  assert.equal(paneIdsAfter.includes(keepPane), true);
});

test("test_closePaneIfOpen_does_nothing_for_a_pane_that_does_not_exist", (t) => {
  // Scenario: a pane that does not exist is not an error.
  // Step 1: start a session, so that the tmux server runs.
  startPane(t, "closeMissing", ["sleep", "60"]);
  // Step 2: close the pane %999999 in a child process.
  const code = `import { closePaneIfOpen } from "./shared/chatSwap.ts"; closePaneIfOpen("%999999");`;
  const close = runInBun(code);
  // Step 3: the call returns without an error.
  assert.equal(close.status, 0, close.stderr);
});

test("test_selectWindowOfPane_makes_the_window_of_the_pane_active", (t) => {
  // Scenario: the window of the given pane becomes the active window.
  // Step 1: start a session with two windows. The first window is active.
  const { sessionName } = startPane(t, "selectWindow", ["sleep", "60"]);
  const secondWindowPane = addBackgroundWindow(sessionName, ["sleep", "60"]);
  const activeBefore = spawnSync("tmux", ["display-message", "-p", "-t", secondWindowPane, "#{window_active}"], { encoding: "utf8" });
  assert.equal(activeBefore.stdout.trim(), "0");
  // Step 2: select the window of the second pane in a child process.
  const code = `import { selectWindowOfPane } from "./shared/chatSwap.ts"; selectWindowOfPane(${JSON.stringify(secondWindowPane)});`;
  const select = runInBun(code);
  assert.equal(select.status, 0, select.stderr);
  // Step 3: the window of the second pane is active.
  const activeAfter = spawnSync("tmux", ["display-message", "-p", "-t", secondWindowPane, "#{window_active}"], { encoding: "utf8" });
  assert.equal(activeAfter.stdout.trim(), "1");
});

test("test_isWindowOfPaneActive_is_true_for_the_pane_of_the_active_window", (t) => {
  // Scenario: the pane of the active window gives true.
  // Step 1: start a session. The pane of its first window is in the active window.
  const { pane } = startPane(t, "window-active", ["sleep", "60"]);
  // Step 2: ask isWindowOfPaneActive in a child process.
  const code = `import { isWindowOfPaneActive } from "./shared/chatSwap.ts"; console.log(JSON.stringify(isWindowOfPaneActive(${JSON.stringify(pane)})));`;
  const check = runInBun(code);
  // Step 3: the call succeeds and the answer is true.
  assert.equal(check.status, 0, check.stderr);
  assert.equal(JSON.parse(check.stdout.trim()), true);
});

test("test_isWindowOfPaneActive_is_false_for_the_pane_of_a_background_window", (t) => {
  // Scenario: the pane of a window that is not active gives false.
  // Step 1: start a session with a first window, which is active.
  const { sessionName } = startPane(t, "window-background", ["sleep", "60"]);
  // Step 2: add a second window in the background and get its pane.
  const backgroundPane = addBackgroundWindow(sessionName, ["sleep", "60"]);
  // Step 3: ask isWindowOfPaneActive in a child process.
  const code = `import { isWindowOfPaneActive } from "./shared/chatSwap.ts"; console.log(JSON.stringify(isWindowOfPaneActive(${JSON.stringify(backgroundPane)})));`;
  const check = runInBun(code);
  // Step 4: the call succeeds and the answer is false.
  assert.equal(check.status, 0, check.stderr);
  assert.equal(JSON.parse(check.stdout.trim()), false);
});

test("test_waitForIdleChat_throws_at_once_for_a_missing_pane", (t) => {
  // Scenario: a pane that does not exist makes the wait fail at once, not after the wait time.
  // Step 1: start a session, so that the tmux server runs.
  startPane(t, "idleMissing", ["sleep", "60"]);
  // Step 2: wait for idle on the pane %999999 with 600 seconds, in a child process. Measure the time.
  const code = `import { waitForIdleChat } from "./shared/chatSwap.ts"; waitForIdleChat("%999999", "gone chat", 600);`;
  const startTime = Date.now();
  const wait = runInBun(code);
  const elapsedMilliseconds = Date.now() - startTime;
  // Step 3: the call fails with the does not exist error, in less than 10 seconds.
  assert.notEqual(wait.status, 0);
  assert.match(wait.stderr, /does not exist/);
  assert.ok(elapsedMilliseconds < 10000, `took ${elapsedMilliseconds} ms`);
});

test("test_waitForIdleChatAndClearInputBox_clears_a_two_line_input_box", (t) => {
  // Scenario: the wait sends Ctrl-E and Ctrl-U until the input box is empty, then returns.
  // Step 1: start a fake chat whose input box holds two lines, and wait until it runs.
  const testFolder = makeTemporaryFolder();
  const receivedFile = join(testFolder, "received.txt");
  const programFile = join(testFolder, "fakeTwoLineInputChat.cjs");
  writeFileSync(programFile, fakeTwoLineInputChatProgram);
  const { pane } = startPane(t, "clear-box", ["node", programFile, receivedFile]);
  for (let waited = 0; waited < 50 && !existsSync(receivedFile); waited++)
    spawnSync("sleep", ["0.1"]);
  assert.equal(existsSync(receivedFile), true);
  spawnSync("sleep", ["0.5"]);
  // Step 2: wait for idle and clear the input box with 30 seconds, in a child process.
  const code = `import { waitForIdleChatAndClearInputBox } from "./shared/chatSwap.ts"; waitForIdleChatAndClearInputBox(${JSON.stringify(pane)}, "fake chat", 30);`;
  const wait = runInBun(code);
  assert.equal(wait.status, 0, wait.stderr);
  // Step 3: the line that starts with the prompt holds nothing after the prompt.
  const capture = spawnSync("tmux", ["capture-pane", "-p", "-t", pane], { encoding: "utf8" });
  assert.equal(capture.status, 0, capture.stderr);
  const promptLine = capture.stdout.split("\n").find((line) => line.startsWith("❯"));
  assert.notEqual(promptLine, undefined);
  assert.equal(promptLine!.slice("❯".length).trim(), "");
  // Step 4: the fake chat received the Ctrl-U byte.
  assert.ok(readFileSync(receivedFile, "utf8").includes("\x15"));
});

test("test_waitForIdleChatAndClearInputBox_throws_at_once_for_a_missing_pane", (t) => {
  // Scenario: a pane that does not exist makes the wait fail at once, not after the wait time.
  // Step 1: start a session, so that the tmux server runs.
  startPane(t, "clearMissing", ["sleep", "60"]);
  // Step 2: wait on the pane %999999 with 600 seconds, in a child process. Measure the time.
  const code = `import { waitForIdleChatAndClearInputBox } from "./shared/chatSwap.ts"; waitForIdleChatAndClearInputBox("%999999", "gone chat", 600);`;
  const startTime = Date.now();
  const wait = runInBun(code);
  const elapsedMilliseconds = Date.now() - startTime;
  // Step 3: the call fails with the does not exist error, in less than 10 seconds.
  assert.notEqual(wait.status, 0);
  assert.match(wait.stderr, /does not exist/);
  assert.ok(elapsedMilliseconds < 10000, `took ${elapsedMilliseconds} ms`);
});

test("test_getGitRootOfWorkDirectory_throws_outside_a_git_repository", () => {
  // Scenario: a work directory outside any git repository makes the call fail with the must start inside a git repository error.
  // Step 1: make a temporary folder and prove that git does not see it as a repository.
  const testFolder = makeTemporaryFolder();
  const gitCheck = spawnSync("git", ["-C", testFolder, "rev-parse"], { encoding: "utf8" });
  assert.notEqual(gitCheck.status, 0);
  // Step 2: ask getGitRootOfWorkDirectory for that folder, in a child process.
  const code = `import { getGitRootOfWorkDirectory } from "./shared/chatSwap.ts"; getGitRootOfWorkDirectory(${JSON.stringify(testFolder)});`;
  const rootCall = runInBun(code);
  // Step 3: the call fails with the must start inside a git repository error.
  assert.notEqual(rootCall.status, 0);
  assert.match(rootCall.stderr, /must start inside a git repository/);
});

test("test_getGitRootOfWorkDirectory_returns_the_root_of_a_git_repository", () => {
  // Scenario: a folder inside a git repository gives back the root folder of that repository.
  // Step 1: make a temporary folder and start a git repository in it.
  const testFolder = makeTemporaryFolder();
  const gitInit = spawnSync("git", ["init", "-q"], { cwd: testFolder, encoding: "utf8" });
  assert.equal(gitInit.status, 0, gitInit.stderr);
  // Step 2: make a sub folder inside the repository.
  const subFolder = join(testFolder, "sub");
  mkdirSync(subFolder);
  // Step 3: ask getGitRootOfWorkDirectory for the sub folder, in a child process.
  const code = `import { getGitRootOfWorkDirectory } from "./shared/chatSwap.ts"; console.log(JSON.stringify(getGitRootOfWorkDirectory(${JSON.stringify(subFolder)})));`;
  const rootCall = runInBun(code);
  // Step 4: the call succeeds and the answer is the repository folder (compared by real path, because macOS temporary folders sit under /private).
  assert.equal(rootCall.status, 0, rootCall.stderr);
  assert.equal(JSON.parse(rootCall.stdout.trim()), realpathSync(testFolder));
});

test("test_waitForIdleChatAndClearInputBox_keeps_waiting_with_no_time_limit", (t) => {
  // Scenario: with an infinite wait time, the wait stays through the busy phase and returns when the chat is idle.
  // Step 1: start a fake chat that is busy for 3 seconds, then idle, and wait until it runs.
  const testFolder = makeTemporaryFolder();
  const startedFile = join(testFolder, "started.txt");
  const programFile = join(testFolder, "fakeBusyThenIdleChat.cjs");
  writeFileSync(programFile, fakeBusyThenIdleChatProgram);
  const { pane } = startPane(t, "no-limit", ["node", programFile, startedFile]);
  for (let waited = 0; waited < 50 && !existsSync(startedFile); waited++)
    spawnSync("sleep", ["0.1"]);
  assert.equal(existsSync(startedFile), true);
  // Step 2: wait with an infinite wait time, in a child process. Measure the time.
  const code = `import { waitForIdleChatAndClearInputBox } from "./shared/chatSwap.ts"; waitForIdleChatAndClearInputBox(${JSON.stringify(pane)}, "busy chat", Number.POSITIVE_INFINITY);`;
  const startTime = Date.now();
  const wait = runInBun(code);
  const elapsedMilliseconds = Date.now() - startTime;
  // Step 3: the call succeeds, and it waited through the busy phase.
  assert.equal(wait.status, 0, wait.stderr);
  assert.ok(elapsedMilliseconds >= 2000, `took ${elapsedMilliseconds} ms`);
});

test("test_waitForIdleChatAndClearInputBox_gives_up_at_a_short_limit", (t) => {
  // Scenario: with a wait time of 1 second, a chat that stays busy for 3 seconds makes the wait fail.
  // Step 1: start the same fake chat in a new pane, and wait until it runs.
  const testFolder = makeTemporaryFolder();
  const startedFile = join(testFolder, "started.txt");
  const programFile = join(testFolder, "fakeBusyThenIdleChat.cjs");
  writeFileSync(programFile, fakeBusyThenIdleChatProgram);
  const { pane } = startPane(t, "short-limit", ["node", programFile, startedFile]);
  for (let waited = 0; waited < 50 && !existsSync(startedFile); waited++)
    spawnSync("sleep", ["0.1"]);
  assert.equal(existsSync(startedFile), true);
  // Step 2: wait with 1 second, in a child process.
  const code = `import { waitForIdleChatAndClearInputBox } from "./shared/chatSwap.ts"; waitForIdleChatAndClearInputBox(${JSON.stringify(pane)}, "busy chat", 1);`;
  const wait = runInBun(code);
  // Step 3: the call fails with the is not idle error.
  assert.notEqual(wait.status, 0);
  assert.match(wait.stderr, /is not idle/);
});

test("test_addSendMessageAllowRuleToProjectSettings_creates_the_file_when_there_is_no_claude_folder", () => {
  // Scenario: a project with no .claude folder gets a settings file that holds the rule.
  // Step 1: make a project folder with no .claude folder.
  const projectRoot = makeTemporaryFolder();
  // Step 2: add the rule.
  addSendMessageAllowRuleToProjectSettings(projectRoot);
  // Step 3: the settings file holds only the rule.
  const settings = JSON.parse(readFileSync(join(projectRoot, ".claude", "settings.json"), "utf8"));
  assert.deepEqual(settings, { permissions: { allow: ["SendMessage"] } });
});

test("test_addSendMessageAllowRuleToProjectSettings_keeps_other_keys_and_other_rules", () => {
  // Scenario: a settings file with other keys and other allow rules gets the new rule and loses nothing.
  // Step 1: write a settings file with an env key, a deny list, and one allow rule.
  const projectRoot = makeTemporaryFolder();
  mkdirSync(join(projectRoot, ".claude"));
  const settingsPath = join(projectRoot, ".claude", "settings.json");
  writeFileSync(settingsPath, JSON.stringify({ env: { A: "1" }, permissions: { allow: ["Bash(ls)"], deny: ["Bash(rm)"] } }));
  // Step 2: add the rule.
  addSendMessageAllowRuleToProjectSettings(projectRoot);
  // Step 3: the new rule is last, and everything else is the same.
  const settings = JSON.parse(readFileSync(settingsPath, "utf8"));
  assert.deepEqual(settings, { env: { A: "1" }, permissions: { allow: ["Bash(ls)", "SendMessage"], deny: ["Bash(rm)"] } });
});

test("test_addSendMessageAllowRuleToProjectSettings_adds_permissions_when_missing", () => {
  // Scenario: a settings file with no permissions key gets one that holds the rule.
  // Step 1: write a settings file with only an env key.
  const projectRoot = makeTemporaryFolder();
  mkdirSync(join(projectRoot, ".claude"));
  const settingsPath = join(projectRoot, ".claude", "settings.json");
  writeFileSync(settingsPath, JSON.stringify({ env: { A: "1" } }));
  // Step 2: add the rule.
  addSendMessageAllowRuleToProjectSettings(projectRoot);
  // Step 3: the permissions key exists with the rule, and the env key stays.
  const settings = JSON.parse(readFileSync(settingsPath, "utf8"));
  assert.deepEqual(settings, { env: { A: "1" }, permissions: { allow: ["SendMessage"] } });
});

test("test_addSendMessageAllowRuleToProjectSettings_leaves_file_bytes_when_rule_exists", () => {
  // Scenario: a settings file that has the rule is not written again.
  // Step 1: write a settings file with odd spacing and the rule.
  const projectRoot = makeTemporaryFolder();
  mkdirSync(join(projectRoot, ".claude"));
  const settingsPath = join(projectRoot, ".claude", "settings.json");
  const originalText = '{"permissions":   {"allow": ["SendMessage"]}}';
  writeFileSync(settingsPath, originalText);
  // Step 2: add the rule.
  addSendMessageAllowRuleToProjectSettings(projectRoot);
  // Step 3: the file text is the same, byte for byte.
  assert.equal(readFileSync(settingsPath, "utf8"), originalText);
});

test("test_addSendMessageAllowRuleToProjectSettings_throws_on_bad_json", () => {
  // Scenario: a settings file with bad JSON makes the function throw.
  // Step 1: write a settings file that is not JSON.
  const projectRoot = makeTemporaryFolder();
  mkdirSync(join(projectRoot, ".claude"));
  writeFileSync(join(projectRoot, ".claude", "settings.json"), "{ not json");
  // Step 2: add the rule, and the call throws.
  assert.throws(() => addSendMessageAllowRuleToProjectSettings(projectRoot));
});
