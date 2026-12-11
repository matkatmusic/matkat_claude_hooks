import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createFolder, getSessionId, writeChatLog } from "./skillBodyEmitterTestSupport.ts";

// function assertWriteChatLogWritesOneAssistantLineWithTheModel(): void {
//     // write a chat log into a home folder
//     const home = createFolder();
//     writeChatLog(home, "claude-sonnet-5-5");
//     // the file name is the session id
//     const logPath = join(home, ".claude", "projects", "demo", `${getSessionId()}.jsonl`);
//     const logText = readFileSync(logPath, "utf8");
//     // the file holds one line that names the model
//     assert.equal(logText.endsWith("\n"), true);
//     const lines = logText.trim().split("\n");
//     assert.equal(lines.length, 1);
//     assert.deepEqual(JSON.parse(lines[0]!), { type: "assistant", message: { model: "claude-sonnet-5-5" } });
// }

// function assertWriteChatLogKeepsAnEmptyModelName(): void {
//     // write a chat log with an empty model name
//     const home = createFolder();
//     writeChatLog(home, "");
//     // the line holds the empty name
//     const logText = readFileSync(join(home, ".claude", "projects", "demo", `${getSessionId()}.jsonl`), "utf8");
//     assert.equal(JSON.parse(logText.trim()).message.model, "");
// }

// function main(): void {
//     test("test_write_chat_log_writes_one_assistant_line_with_the_model", assertWriteChatLogWritesOneAssistantLineWithTheModel);
//     test("test_write_chat_log_keeps_an_empty_model_name", assertWriteChatLogKeepsAnEmptyModelName);
// }

// if (import.meta.main) {
//     main();
// }
