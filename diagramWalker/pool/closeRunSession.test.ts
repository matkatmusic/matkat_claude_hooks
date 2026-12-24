import { test } from "node:test";
import { assertMarkedSessionCloses, assertOldEndLineIsIgnored, assertSessionWithHelperPaneStays, assertSessionWithNoEndLineStays, assertSimilarNameStays, assertUnmarkedSessionStays, executeWithCloseBed } from "./closeRunSessionTestHelpers.ts";

test("test_closeRunSession_closes_a_marked_session_after_the_end_line", { timeout: 60000 }, () => executeWithCloseBed("run", assertMarkedSessionCloses));
test("test_closeRunSession_keeps_a_session_with_no_mark", { timeout: 60000 }, () => executeWithCloseBed("run", assertUnmarkedSessionStays));
test("test_closeRunSession_keeps_the_session_when_a_helper_pane_is_left", { timeout: 60000 }, () => executeWithCloseBed("run", assertSessionWithHelperPaneStays));
test("test_closeRunSession_keeps_the_session_when_no_end_line_comes", { timeout: 60000 }, () => executeWithCloseBed("run", assertSessionWithNoEndLineStays));
test("test_closeRunSession_ignores_an_old_end_line", { timeout: 60000 }, () => executeWithCloseBed("run", assertOldEndLineIsIgnored));
test("test_closeRunSession_keeps_a_session_with_a_similar_name", { timeout: 60000 }, () => executeWithCloseBed("run", assertSimilarNameStays));

// turned off: a test must not compare with a .mmd file (user order)
// test("test_mainLoop_runs_closeRunSession_only_before_the_complete_exit", () => {
//     const diagram = readFileSync(join(import.meta.dirname, "..", "diagrams", "debtRatchet", "mainLoop.mmd"), "utf8");
//     assert.equal(diagram.split("closeRunSession.ts").length, 2);
//     assert.ok(diagram.includes("B_SUMMARIZE_DONE --> B_CLOSE_SESSION\n"));
//     assert.ok(diagram.includes("B_CLOSE_SESSION --> B_NEW_9\n"));
// });
