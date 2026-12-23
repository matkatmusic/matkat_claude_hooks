import { test } from "node:test";
import { assertNamePicksApplyAfterLastRelease } from "./takeReleaseJoinTestHelpers.ts";

test("test_four_functionName_picks_are_applied_after_the_last_release", { timeout: 120000 }, () => {
    assertNamePicksApplyAfterLastRelease();
});
