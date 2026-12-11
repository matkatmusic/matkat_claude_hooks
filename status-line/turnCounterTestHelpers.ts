// test-helpers
import type { Sitting } from "../shared/sessionState.ts";
import { applyEvent } from "./turnCounter.ts";

export function getSampleEvents(): string[] {
    return [
        "SessionStart",
        "Stop",
        "Stop",
        "StopFailure",
        "SessionEnd",
        "SessionStart",
        "Stop",
    ];
}

export function computeSittingsAfterEvents(): Sitting[] {
    const events = getSampleEvents();
    let sittings: Sitting[] = [];
    let clock = 1000;
    for (const event of events)
        sittings = applyEvent(sittings, event, clock++);
    return sittings;
}
