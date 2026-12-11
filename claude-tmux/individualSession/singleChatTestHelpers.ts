// test-helpers
import { parseSingleChatArguments } from "./singleChat.ts";

export function parseArgumentsWithoutName(): void {
    parseSingleChatArguments([], "fable");
}

export function parseArgumentsWithUnknownFlag(): void {
    parseSingleChatArguments(["--name", "bed", "--job", "x"], "fable");
}

export function parseArgumentsWithNegativeHelperCount(): void {
    parseSingleChatArguments(["--name", "bed", "--numHelpers", "-1"], "fable");
}

export function parseArgumentsWithTextHelperCount(): void {
    parseSingleChatArguments(["--name", "bed", "--numHelpers", "abc"], "fable");
}
