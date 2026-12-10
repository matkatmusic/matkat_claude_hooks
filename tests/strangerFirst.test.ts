import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { getStrangerTaskListId } from "./strangerScenarioConstants.ts";
import { writeTaskListSettings } from "./strangerFirst.ts";

// weak test (2): checks only the argument count, so it passes with an empty function body

function assertWriteTaskListSettingsWritesTaskListIdAndMakesTaskFolder() {
    const bed = mkdtempSync(path.join(tmpdir(), "stranger-first-bed-"));
    const config = mkdtempSync(path.join(tmpdir(), "stranger-first-config-"));
    writeTaskListSettings(bed, config);
    const settings = JSON.parse(readFileSync(path.join(bed, "project", ".claude", "settings.json"), "utf8"));
    assert.equal(settings.env.CLAUDE_CODE_TASK_LIST_ID, getStrangerTaskListId());
    assert.equal(existsSync(path.join(config, "tasks", getStrangerTaskListId())), true);
}

test("writeTaskListSettings writes the task list id into the project settings and makes its task folder", assertWriteTaskListSettingsWritesTaskListIdAndMakesTaskFolder);
