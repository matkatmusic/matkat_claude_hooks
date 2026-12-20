// test-helpers
import { strict as assert } from "node:assert";
import { applyReflowToSource } from "./reflowSource.ts";

export enum CommentLanguage {
    TypeScript = "typescript",
    Python = "python",
}

export function listCommentLanguages(): CommentLanguage[] {
    return [CommentLanguage.TypeScript, CommentLanguage.Python];
}

function getCommentMarker(language: CommentLanguage): string {
    if (language === CommentLanguage.Python)
        return "#";
    return "//";
}

function getSourcePath(language: CommentLanguage): string {
    if (language === CommentLanguage.Python)
        return "sample.py";
    return "sample.ts";
}

function buildCommentSource(bodies: string[], indent: string, language: CommentLanguage): string {
    const marker = getCommentMarker(language);
    const lines: string[] = [];
    for (const body of bodies)
        lines.push(`${indent}${marker} ${body}`.trimEnd());
    return lines.join("\n");
}

export function listJoinedBodies(bodies: string[], indent: string, language: CommentLanguage): string[] {
    const source = buildCommentSource(bodies, indent, language);
    const { text } = applyReflowToSource(source, getSourcePath(language));
    const marker = getCommentMarker(language);
    const joinedBodies: string[] = [];
    for (const line of text.split("\n"))
        joinedBodies.push(line.trim().slice(marker.length).trim());
    return joinedBodies;
}

export function assertBodiesStayOnTheirOwnLines(bodies: string[], indent = ""): void {
    for (const language of listCommentLanguages())
        assert.deepEqual(listJoinedBodies(bodies, indent, language), bodies, language);
}

export function assertBodiesJoinIntoOneLine(bodies: string[], expectedLine: string): void {
    for (const language of listCommentLanguages())
        assert.deepEqual(listJoinedBodies(bodies, "", language), [expectedLine], language);
}
