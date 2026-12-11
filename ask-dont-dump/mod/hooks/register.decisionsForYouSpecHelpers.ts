// test-helpers
// @ts-ignore node:child_process has no types in this tsconfig
import { spawnSync } from "node:child_process";
import { getReplyChecks } from "./replyChecks";
import { buildPrompt } from "./haikuChecker";
import { parseYesPhrase } from "./nudgeFile";

function getQuestionOrChoiceCheck() {
    return getReplyChecks()[2];
}

function fetchHaikuReply(prompt: string): string {
    const proc = spawnSync(
        "claude",
        ["-p", "--model", "claude-haiku-5-5", "--setting-sources", "", "--system-prompt", "You are a reviewer of assistant replies, tasked with determining if the assistant's reply matches certain criteria. Follow the prompt.", "--tools", "", "--no-session-persistence", "--disable-slash-commands", "--output-format", "json"],
        { input: prompt, encoding: "utf8" },
    );
    if (proc.status !== 0)
        throw new Error(`exit ${proc.status}: ${proc.stderr}`);
    const envelope = JSON.parse(proc.stdout);
    return envelope.result;
}

export function buildReplyWithList(heading: string): string {
    return [
        "I moved the helper into its own file and the test passes.",
        "",
        heading,
        "1. Keep the old file or remove it.",
        "2. Run the full suite now or later.",
    ].join("\n");
}

export function fetchReplyCheck(reply: string): { haikuText: string; phrase: string } {
    const questionOrChoiceCheck = getQuestionOrChoiceCheck();
    if (questionOrChoiceCheck === undefined)
        throw new Error('REPLY_CHECKS has no third check');
    const prompt = buildPrompt(questionOrChoiceCheck, reply, [], []);
    const haikuText = fetchHaikuReply(prompt);
    const phrase = parseYesPhrase(haikuText, reply);
    // @ts-ignore console has no types in this tsconfig
    console.log(`Haiku raw reply: ${JSON.stringify(haikuText)}`);
    return { haikuText, phrase };
}
