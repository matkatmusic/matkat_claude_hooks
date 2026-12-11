// test-helpers
import type { TestContext } from "node:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { launchPane } from "./chatTestHelpers.ts";
import { getForegroundProcessIdOfPane } from "./chatPane.ts";

// A resumed chat is a child of the user's shell: the pane stays open when the chat ends.
export function launchChatInUserShell(t: TestContext): { pane: string; chatProcessId: string; shellKeysFile: string } {
    const testFolder = mkdtempSync(join(tmpdir(), "resumed-chat-"));
    const chatFile = join(testFolder, "chat.sh");
    const shellKeysFile = join(testFolder, "shellKeys.txt");
    // The ended chat leaves a prompt line with text, so the pane never looks like an empty input box.
    writeFileSync(chatFile, "printf '❯ '\nIFS= read -r line\nprintf '❯ left over text'\n");
    // After the chat ends, the shell stores each key that reaches it.
    const shellProgram = `set -m; bash '${chatFile}'; stty raw -echo; cat > '${shellKeysFile}'`;
    const { pane } = launchPane(t, `resumed-${basename(testFolder)}`, ["bash", "-c", shellProgram]);
    return { pane, chatProcessId: getForegroundProcessIdOfPane(pane), shellKeysFile };
}
