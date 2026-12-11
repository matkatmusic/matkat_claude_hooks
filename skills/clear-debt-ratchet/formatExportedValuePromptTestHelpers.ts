// test-helpers
import type { ExportedValueJob } from "./exportedValueJobs.ts";

export function createJob(): ExportedValueJob {
    return { sourcePath: "/p/a.ts", valueNames: ["VALUE"], messages: [], fileSet: ["/p/a.ts", "/p/b.ts"] };
}
