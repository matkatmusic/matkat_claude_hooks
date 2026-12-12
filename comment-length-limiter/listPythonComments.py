import ast
import io
import json
import sys
import tokenize


def appendFullLineIndex(lineIndexes: list[int], token: tokenize.TokenInfo) -> None:
    textBefore = token.line[: token.start[1]]
    strippedBefore = textBefore.strip()
    if strippedBefore == "":
        lineIndexes.append(token.start[0] - 1)


def listFullLineCommentIndexes(source: str) -> list[int]:
    lineIndexes = []
    reader = io.StringIO(source).readline
    for token in tokenize.generate_tokens(reader):
        isComment = token.type == tokenize.COMMENT
        if isComment:
            appendFullLineIndex(lineIndexes, token)
    return lineIndexes


def main() -> None:
    request = json.load(sys.stdin)
    source = request["source"].removeprefix("﻿")
    treeText = ast.dump(ast.parse(source))
    indexes = listFullLineCommentIndexes(source)
    print(json.dumps({"tree": treeText, "commentLineIndexes": indexes}))


if __name__ == "__main__":
    main()
