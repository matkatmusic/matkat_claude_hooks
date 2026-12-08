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

function test_writeHandoffDoneMarker_creates_the_marker_file_of_the_session(): void {
    // Scenario: the marker file of the session exists after the call.  Step 1: make an empty dispatcher folder.
    const dispatcherFolder = createTemporaryFolder();
    // Step 2: write the marker of session sess-1.
    writeHandoffDoneMarker(dispatcherFolder, "sess-1");
    // Step 3: the marker file exists.
    assert.equal(existsSync(`${dispatcherFolder}/handoff-done/sess-1`), true);
}

function test_removeHandoffDoneMarker_removes_the_marker_file_of_the_session(): void {
    // Scenario: the marker file is gone after the call.  Step 1: write the marker of session sess-1.
    const dispatcherFolder = createTemporaryFolder();
    writeHandoffDoneMarker(dispatcherFolder, "sess-1");
    assert.equal(existsSync(`${dispatcherFolder}/handoff-done/sess-1`), true);
    // Step 2: remove the marker.
    removeHandoffDoneMarker(dispatcherFolder, "sess-1");
    // Step 3: the marker file is gone.
    assert.equal(existsSync(`${dispatcherFolder}/handoff-done/sess-1`), false);
}

function test_removeHandoffDoneMarker_throws_when_the_marker_is_missing(): void {
    // Scenario: removing a missing marker is an error.  Step 1: make a dispatcher folder with a handoff-done folder.
    const dispatcherFolder = createTemporaryFolder();
    mkdirSync(`${dispatcherFolder}/handoff-done`);
    function removeMissingHandoffDoneMarker(): void {
        removeHandoffDoneMarker(dispatcherFolder, "sess-1");
    }
    // Step 2 and 3: remove the marker. The call throws.
    assert.throws(removeMissingHandoffDoneMarker);
}

function test_buildHandoffPathMarkerPath_gives_the_handoff_path_folder_and_the_session_id(): void {
    // Scenario: the marker path is in the handoff-path folder.  Step 1 and 2: build the path for sess-1.
    const markerPath = buildHandoffPathMarkerPath("/dispatcher", "sess-1");
    // Step 3: the path is the dispatcher folder, handoff-path, and the session id.
    assert.equal(markerPath, "/dispatcher/handoff-path/sess-1");
}

function test_writeHandoffPathMarker_writes_the_handoff_file_path_as_the_whole_content(): void {
    // Scenario: the marker file holds the handoff file path and nothing else.  Step 1: make an empty dispatcher folder.
    const dispatcherFolder = createTemporaryFolder();
    // Step 2: write the marker of session sess-1 with a handoff file path.
    writeHandoffPathMarker(dispatcherFolder, "sess-1", "/idle/2026-11-18-0907-abcdefgh.json");
    // Step 3: the marker content is exactly the handoff file path, with no line break.
    assert.equal(readFileSync(`${dispatcherFolder}/handoff-path/sess-1`, "utf8"), "/idle/2026-11-18-0907-abcdefgh.json");
}

function test_removeHandoffPathMarker_removes_the_marker_file(): void {
    // Scenario: the marker file is gone after the call.  Step 1: write the marker of session sess-1.
    const dispatcherFolder = createTemporaryFolder();
    writeHandoffPathMarker(dispatcherFolder, "sess-1", "/idle/handoff.json");
    assert.equal(existsSync(`${dispatcherFolder}/handoff-path/sess-1`), true);
    // Step 2: remove the marker.
    removeHandoffPathMarker(dispatcherFolder, "sess-1");
    // Step 3: the marker file is gone.
    assert.equal(existsSync(`${dispatcherFolder}/handoff-path/sess-1`), false);
}

function test_removeHandoffPathMarker_does_not_throw_when_the_marker_is_missing(): void {
    // Scenario: removing a missing marker is not an error.  Step 1: make an empty dispatcher folder.
    const dispatcherFolder = createTemporaryFolder();
    function removeMissingHandoffPathMarker(): void {
        removeHandoffPathMarker(dispatcherFolder, "sess-1");
    }
    // Step 2 and 3: remove the marker. The call does not throw.
    assert.doesNotThrow(removeMissingHandoffPathMarker);
}

function test_writeSwapFailedMarker_creates_the_marker_file_of_the_session(): void {
    // Scenario: the swap-failed marker file of the session exists after the call.  Step 1: make an empty dispatcher folder.
    const dispatcherFolder = createTemporaryFolder();
    // Step 2: write the swap-failed marker of session sess-1.
    writeSwapFailedMarker(dispatcherFolder, "sess-1");
    // Step 3: the marker file exists.
    assert.equal(existsSync(`${dispatcherFolder}/swap-failed/sess-1`), true);
}

test("test_writeHandoffDoneMarker_creates_the_marker_file_of_the_session", test_writeHandoffDoneMarker_creates_the_marker_file_of_the_session);
test("test_removeHandoffDoneMarker_removes_the_marker_file_of_the_session", test_removeHandoffDoneMarker_removes_the_marker_file_of_the_session);
test("test_removeHandoffDoneMarker_throws_when_the_marker_is_missing", test_removeHandoffDoneMarker_throws_when_the_marker_is_missing);
test("test_buildHandoffPathMarkerPath_gives_the_handoff_path_folder_and_the_session_id", test_buildHandoffPathMarkerPath_gives_the_handoff_path_folder_and_the_session_id);
test("test_writeHandoffPathMarker_writes_the_handoff_file_path_as_the_whole_content", test_writeHandoffPathMarker_writes_the_handoff_file_path_as_the_whole_content);
test("test_removeHandoffPathMarker_removes_the_marker_file", test_removeHandoffPathMarker_removes_the_marker_file);
test("test_removeHandoffPathMarker_does_not_throw_when_the_marker_is_missing", test_removeHandoffPathMarker_does_not_throw_when_the_marker_is_missing);
test("test_writeSwapFailedMarker_creates_the_marker_file_of_the_session", test_writeSwapFailedMarker_creates_the_marker_file_of_the_session);
