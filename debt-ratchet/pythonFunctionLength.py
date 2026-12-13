import ast

from pythonSource import DebtMessage, SourceFile, buildNodeMessage


def containsCodeBefore(source: SourceFile, node: ast.stmt) -> bool:
    lineBytes = source.lines[node.lineno - 1].encode("utf-8")
    textBefore = lineBytes[: node.col_offset].strip()
    return textBefore != b""


def containsCodeAfter(source: SourceFile, node: ast.stmt) -> bool:
    lineBytes = source.lines[node.end_lineno - 1].encode("utf-8")
    textAfter = lineBytes[node.end_col_offset :].strip()
    if textAfter.startswith(b"#"):
        return False
    return textAfter != b""


def computeDocstringLineNumbers(source: SourceFile, node: ast.AST) -> range:
    docstring = ast.get_docstring(node)
    if docstring is None:
        return range(0)
    first = node.body[0]
    # return range(first.lineno, first.end_lineno + 1)
    startLine = first.lineno
    endLine = first.end_lineno + 1
    isAfterCode = containsCodeBefore(source, first)
    if isAfterCode:
        startLine += 1
    isBeforeCode = containsCodeAfter(source, first)
    if isBeforeCode:
        endLine -= 1
    return range(startLine, endLine)


def countFunctionLines(source: SourceFile, node: ast.AST) -> int:
    docstringLineNumbers = computeDocstringLineNumbers(source, node)
    lineCount = 0
    for lineNumber in range(node.lineno, node.end_lineno + 1):
        if lineNumber not in docstringLineNumbers:
            lineText = source.lines[lineNumber - 1].strip()
            isComment = lineText.startswith("#")
            if lineText:
                if not isComment:
                    lineCount += 1
    return lineCount


def listLengthMessages(source: SourceFile, request: dict) -> list[dict]:
    maxLines = request["maxFunctionLines"]
    messages = []
    for node in ast.walk(source.tree):
        if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef):
            lineCount = countFunctionLines(source, node)
            if lineCount > maxLines:
                text = DebtMessage.TooLong.format(
                    name=node.name, lineCount=lineCount, maxLines=maxLines
                )
                messages.append(buildNodeMessage(source, node, text))
    return messages
