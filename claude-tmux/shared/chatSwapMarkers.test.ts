import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createTemporaryFolder } from "./chatTestHelpers.ts";
import {
    writeHandoffDoneMarker,
    removeHandoffDoneMarker,
    buildHandoffPathMarkerPath,
    writeHandoffPathMarker,
    removeHandoffPathMarker,
    writeSwapFailedMarker,
} from "./chatSwap.ts";

test("test_writeHandoffDoneMarker_creates_the_marker_file_of_the_session", () => {
    // Scenario: the marker file of the session exists after the call.  Step 1: make an empty dispatcher folder.
    const dispatcherFolder = createTemporaryFolder();
    // Step 2: write the marker of session sess-1.
    writeHandoffDoneMarker(dispatcherFolder, "sess-1");
    // Step 3: the marker file exists.
    assert.equal(existsSync(`${dispatcherFolder}/handoff-done/sess-1`), true);
});

test("test_removeHandoffDoneMarker_removes_the_marker_file_of_the_session", () => {
    // Scenario: the marker file is gone after the call.  Step 1: write the marker of session sess-1.
    const dispatcherFolder = createTemporaryFolder();
    writeHandoffDoneMarker(dispatcherFolder, "sess-1");
    assert.equal(existsSync(`${dispatcherFolder}/handoff-done/sess-1`), true);
    // Step 2: remove the marker.
    removeHandoffDoneMarker(dispatcherFolder, "sess-1");
    // Step 3: the marker file is gone.
    assert.equal(existsSync(`${dispatcherFolder}/handoff-done/sess-1`), false);
});

test("test_removeHandoffDoneMarker_throws_when_the_marker_is_missing", () => {
    // Scenario: removing a missing marker is an error.  Step 1: make a dispatcher folder with a handoff-done folder.
    const dispatcherFolder = createTemporaryFolder();
    mkdirSync(`${dispatcherFolder}/handoff-done`);
    function removeMissingHandoffDoneMarker(): void {
        removeHandoffDoneMarker(dispatcherFolder, "sess-1");
    }
    // Step 2 and 3: remove the marker. The call throws.
    assert.throws(removeMissingHandoffDoneMarker);
});

test("test_buildHandoffPathMarkerPath_gives_the_handoff_path_folder_and_the_session_id", () => {
    // Scenario: the marker path is in the handoff-path folder.  Step 1 and 2: build the path for sess-1.
    const markerPath = buildHandoffPathMarkerPath("/dispatcher", "sess-1");
    // Step 3: the path is the dispatcher folder, handoff-path, and the session id.
    assert.equal(markerPath, "/dispatcher/handoff-path/sess-1");
});

test("test_writeHandoffPathMarker_writes_the_handoff_file_path_as_the_whole_content", () => {
    // Scenario: the marker file holds the handoff file path and nothing else.  Step 1: make an empty dispatcher folder.
    const dispatcherFolder = createTemporaryFolder();
    // Step 2: write the marker of session sess-1 with a handoff file path.
    writeHandoffPathMarker(dispatcherFolder, "sess-1", "/idle/2026-11-18-0907-abcdefgh.json");
    // Step 3: the marker content is exactly the handoff file path, with no line break.
    assert.equal(readFileSync(`${dispatcherFolder}/handoff-path/sess-1`, "utf8"), "/idle/2026-11-18-0907-abcdefgh.json");
});

test("test_removeHandoffPathMarker_removes_the_marker_file", () => {
    // Scenario: the marker file is gone after the call.  Step 1: write the marker of session sess-1.
    const dispatcherFolder = createTemporaryFolder();
    writeHandoffPathMarker(dispatcherFolder, "sess-1", "/idle/handoff.json");
    assert.equal(existsSync(`${dispatcherFolder}/handoff-path/sess-1`), true);
    // Step 2: remove the marker.
    removeHandoffPathMarker(dispatcherFolder, "sess-1");
    // Step 3: the marker file is gone.
    assert.equal(existsSync(`${dispatcherFolder}/handoff-path/sess-1`), false);
});

test("test_removeHandoffPathMarker_does_not_throw_when_the_marker_is_missing", () => {
    // Scenario: removing a missing marker is not an error.  Step 1: make an empty dispatcher folder.
    const dispatcherFolder = createTemporaryFolder();
    function removeMissingHandoffPathMarker(): void {
        removeHandoffPathMarker(dispatcherFolder, "sess-1");
    }
    // Step 2 and 3: remove the marker. The call does not throw.
    assert.doesNotThrow(removeMissingHandoffPathMarker);
});

test("test_writeSwapFailedMarker_creates_the_marker_file_of_the_session", () => {
    // Scenario: the swap-failed marker file of the session exists after the call.  Step 1: make an empty dispatcher folder.
    const dispatcherFolder = createTemporaryFolder();
    // Step 2: write the swap-failed marker of session sess-1.
    writeSwapFailedMarker(dispatcherFolder, "sess-1");
    // Step 3: the marker file exists.
    assert.equal(existsSync(`${dispatcherFolder}/swap-failed/sess-1`), true);
});
