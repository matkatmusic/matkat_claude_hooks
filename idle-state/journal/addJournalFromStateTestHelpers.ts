// test-helpers
import { buildJournalAdditions } from "./addJournalFromState.ts";
import { buildLogText, createEntry, createTwoDateLog, getSessionId } from "./journalTestHelpers.ts";
import type { JournalAddition } from "./journalTypes.ts";

export function buildMarkedAdditions(): JournalAddition[] {
    const entry = { ...createEntry("late work"), notVerified: "no commit with this hash" };
    const state = { sessionId: getSessionId(), journal: [entry], proofCorrectionRounds: 2 };
    return buildJournalAdditions(state, buildLogText(createTwoDateLog()));
}
