import { test } from "node:test";
import { assertPlaceListsMatchTextLists, assertProblemPlace, validatePlacedText } from "./verifyPlacesTestHelpers.ts";
import { buildCommandDiagramText } from "./verifyRunLineTestHelpers.ts";

test("place of a run line with a refused character is noteKeyword run", () => {
    const result = validatePlacedText(buildCommandDiagramText("run: bun make.ts ; ls<br/>limit: 5"));
    assertProblemPlace(result, "the run: line has the character ;", { blockId: "B_RUN", part: "noteKeyword", name: "run" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a runner word with a character that is not allowed is noteKeyword run", () => {
    const result = validatePlacedText(buildCommandDiagramText("run: ba=sh make.ts<br/>limit: 5"));
    assertProblemPlace(result, "the first word of the run: line must hold only", { blockId: "B_RUN", part: "noteKeyword", name: "run" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a run line with no source file is noteKeyword run", () => {
    const result = validatePlacedText(buildCommandDiagramText("run: bun<br/>limit: 5"));
    assertProblemPlace(result, "the run: line needs a source file after the runner", { blockId: "B_RUN", part: "noteKeyword", name: "run" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a source file that does not exist is noteKeyword run", () => {
    const result = validatePlacedText(buildCommandDiagramText("run: bash -c make.ts<br/>limit: 5"));
    assertProblemPlace(result, "the second word of the run: line must be a source file that exists", { blockId: "B_RUN", part: "noteKeyword", name: "run" });
    assertPlaceListsMatchTextLists(result);
});

test("place of an arg line with no text is noteKeyword arg", () => {
    const result = validatePlacedText(buildCommandDiagramText("run: bun make.ts<br/>arg:<br/>limit: 5"));
    assertProblemPlace(result, "an arg: line needs text", { blockId: "B_RUN", part: "noteKeyword", name: "arg" });
    assertPlaceListsMatchTextLists(result);
});
