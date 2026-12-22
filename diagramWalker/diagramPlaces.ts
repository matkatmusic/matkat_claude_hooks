// The place of a verifier problem: the part of a block where the problem is. No line numbers.
export enum PlacePart {
    Declaration = "declaration",
    NoteKeyword = "noteKeyword",
    Arrow = "arrow",
    ClassLine = "classLine",
    PropsKey = "propsKey",
}

// name: the note keyword (NoteKeyword), the ID of the block at the other end of the arrow (Arrow), the props key (PropsKey), or null.
export interface ProblemPlace {
    blockId: string;
    part: PlacePart;
    name: string | null;
}

// A problem or warning text with its place. The place is null for a problem of the whole diagram.
export interface PlacedLine {
    text: string;
    place: ProblemPlace | null;
}
