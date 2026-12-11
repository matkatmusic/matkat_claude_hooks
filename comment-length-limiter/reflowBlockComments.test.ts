// One subtest per block comment from plans/layer2-mockup/index.html. Run: node --test "*.test.ts"
import { test } from "node:test";
import { executeAllBlockSubtests } from "./reflowBlockCommentsTestHelpers.ts";

test("every css and html block comment reflows without losing words or markers", async (t) => {
    await executeAllBlockSubtests(t);
});

// weak test (4): same as "html block @602: commented-out markup keeps its exact bytes"
