// test-helpers
function getFakeExitChatArgumentsCode(): string {
    return `
const fs = require("node:fs");
const [receivedFile, resultFile, helperDoneText, ignoresExit] = process.argv.slice(2);
const startedAt = Date.now();
`;
}

function getFakeExitChatDialogScreenCode(): string {
    return `const dialogScreen = "\\x1b[2J\\x1b[H" + [
  "Background work is running",
  "The following will stop when you exit:",
  "",
  "subagent · Apply blocked handoff steps",
  "",
  "❯ 1. Exit and stop tasks",
  "2. Move to background and exit",
  "3. Stay",
  "",
  "Enter to confirm · Esc to cancel",
].join("\\r\\n");`;
}

function getFakeExitChatStateCode(): string {
    return `
process.stdin.setRawMode(true);
process.stdout.write("\\x1b[?2004h❯ ");
let received = "";
let pendingInput = "";
let inDialog = false;
fs.writeFileSync(receivedFile, received);
`;
}

function getFakeExitChatHelperCode(): string {
    return `
function helperIsRunning() {
  if (helperDoneText === "never")
    return true;
  return Date.now() - startedAt < Number(helperDoneText);
}
`;
}

function getFakeExitChatDialogInputCode(): string {
    return `function handleDialogText(text) {
  if (text === "\\x1b") {
    inDialog = false;
    process.stdout.write("\\x1b[2J\\x1b[H❯ ");
    return;
  }
  if (text === "\\r") {
    fs.writeFileSync(resultFile, "exited-with-stop");
    process.exit(0);
  }
}`;
}

function getFakeExitChatExitCommandCode(): string {
    return `function handleExitCommand() {
  if (ignoresExit === "yes") {
    process.stdout.write("\\r\\x1b[2K❯ ");
    return;
  }
  if (helperIsRunning()) {
    inDialog = true;
    process.stdout.write(dialogScreen);
    return;
  }
  fs.writeFileSync(resultFile, "exited-clean");
  process.exit(0);
}`;
}

function getFakeExitChatEnterCode(): string {
    return `
function handleEnterText() {
  const exitWasPasted = pendingInput.endsWith("\\x1b[200~/exit\\x1b[201~");
  pendingInput = "";
  if (exitWasPasted)
    handleExitCommand();
}
`;
}

function getFakeExitChatInputTextCode(): string {
    return `function handleInputText(text) {
  if (inDialog) {
    handleDialogText(text);
    return;
  }
  if (text !== "\\r") {
    pendingInput += text;
    return;
  }
  handleEnterText();
}`;
}

function getFakeExitChatDataCode(): string {
    return `
process.stdin.on("data", (chunk) => {
  const text = chunk.toString();
  received += text;
  fs.writeFileSync(receivedFile, received);
  handleInputText(text);
});
`;
}

export function getFakeExitChatProgram(): string {
    return [
        getFakeExitChatArgumentsCode(),
        getFakeExitChatDialogScreenCode(),
        getFakeExitChatStateCode(),
        getFakeExitChatHelperCode(),
        getFakeExitChatDialogInputCode(),
        getFakeExitChatExitCommandCode(),
        getFakeExitChatEnterCode(),
        getFakeExitChatInputTextCode(),
        getFakeExitChatDataCode(),
    ].join("\n");
}
