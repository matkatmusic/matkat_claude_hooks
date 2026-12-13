import ast
import builtins
import json
import sys

from pythonCodeBlocks import computeFaultLine, listBoundNames, parseBlock


# MODULE_NAMES = {"__file__", "__name__", "__doc__", "__package__", "__spec__", "__loader__", "__builtins__"}
def listModuleNames() -> set[str]:
    return {
        "__file__",
        "__name__",
        "__doc__",
        "__package__",
        "__spec__",
        "__loader__",
        "__builtins__",
    }


# def uncommentLine(line: str) -> str:
#     return line.rstrip("\r").lstrip().removeprefix("#")
def removeCommentMarker(line: str) -> str:
    lineText = line.rstrip("\r")
    trimmedText = lineText.lstrip()
    return trimmedText.removeprefix("#")


def isStatementLine(text: str) -> bool:
    stripped = text.strip()
    hasText = stripped != ""
    isNote = stripped.startswith("#")
    return hasText and not isNote


def computeIndentWidth(text: str) -> int:
    return len(text) - len(text.lstrip())


def computeStartIndentLimit(texts: list[str]) -> int:
    for text in texts:
        isStatement = isStatementLine(text)
        if isStatement:
            return computeIndentWidth(text)
    return 0


def isBlockStart(text: str, indentLimit: int) -> bool:
    isStatement = isStatementLine(text)
    isDeeper = computeIndentWidth(text) > indentLimit
    return isStatement and not isDeeper


# A block ends before a line without the first line's indent: it cannot dedent.
def listDedentedTexts(texts: list[str], start: int) -> list[str]:
    indent = texts[start][: computeIndentWidth(texts[start])]
    dedentedTexts = []
    for text in texts[start:]:
        hasText = text.strip() != ""
        hasIndent = text.startswith(indent)
        isOutdented = hasText and not hasIndent
        if isOutdented:
            break
        dedentedTexts.append(text.removeprefix(indent))
    return dedentedTexts


def computeCodeLength(blockTexts: list[str], knownNames: set[str]) -> int:
    length = len(blockTexts)
    while length > 0:
        tree = parseBlock("\n".join(blockTexts[:length]))
        faultLine = computeFaultLine(tree, knownNames)
        isFault = faultLine > 0
        if isFault:
            length = min(length, faultLine) - 1
            continue
        isEndLine = isStatementLine(blockTexts[length - 1])
        if isEndLine:
            return length
        length -= 1
    return 0


def listRunTexts(lines: list[str], run: list[int]) -> list[str]:
    texts = []
    for index in run:
        texts.append(removeCommentMarker(lines[index]))
    return texts


# ponytail: each start line parses the rest of the run, so n lines cost about n*n/2.
def listRunCodeIndexes(lines: list[str], run: list[int], names: set[str]) -> list[int]:
    # texts = [uncommentLine(lines[index]) for index in run]
    texts = listRunTexts(lines, run)
    indentLimit = computeStartIndentLimit(texts)
    codeIndexes = []
    start = 0
    while start < len(run):
        end = start
        isStart = isBlockStart(texts[start], indentLimit)
        if isStart:
            end = start + computeCodeLength(listDedentedTexts(texts, start), names)
        codeIndexes.extend(run[start:end])
        start = max(end, start + 1)
    return codeIndexes


def main() -> None:
    request = json.load(sys.stdin)
    source = request["source"].removeprefix("﻿")
    # knownNames = listBoundNames(ast.parse(source)) | set(dir(builtins)) | MODULE_NAMES
    knownNames = (
        listBoundNames(ast.parse(source)) | set(dir(builtins)) | listModuleNames()
    )
    lines = source.split("\n")
    codeLineIndexes = []
    for run in request["runs"]:
        codeLineIndexes.extend(listRunCodeIndexes(lines, run, knownNames))
    print(json.dumps({"codeLineIndexes": codeLineIndexes}))


if __name__ == "__main__":
    main()
