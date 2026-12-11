// test-helpers
// @ts-ignore node:fs has no types in this tsconfig
import { readFileSync } from "node:fs";
import { readValue } from "./dispatchSettings";
import { readEnabledQuestions } from "./typesafeQuestionLoader";

// an engine whose user settings file holds only the given questions path
function createRecordingEngine(pluginRoot: string, userSettings: string, filesRead: string[]) {
    const read = async function readRecordedFile(path: string): Promise<string> {
        const isUserSettingsFile = path.endsWith("/user-dispatch.json");
        if (isUserSettingsFile)
            return userSettings;
        filesRead.push(path);
        return readFileSync(path, "utf8");
    };
    return { plugin: { root: pluginRoot }, fs: { exists: async () => true, read } };
}

export async function listQuestionFilesRead(hooksFolder: string, settingValue: string): Promise<string[]> {
    const userSettings = JSON.stringify({ values: { "ask-dont-dump": { typesafeQuestions: settingValue } } });
    const filesRead: string[] = [];
    const engine = createRecordingEngine(hooksFolder.slice(0, -"/hooks".length), userSettings, filesRead);
    const questionsPath = await readValue(engine as never, "ask-dont-dump", "typesafeQuestions");
    await readEnabledQuestions(engine as never, String(questionsPath));
    return filesRead;
}
