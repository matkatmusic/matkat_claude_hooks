import ast
from pathlib import Path

from pythonImportEdits import applyEdits, formatEdit, listLineStarts
from pythonSplitCut import findStartLine, listUsedNames


def findBoundAlias(alias: ast.alias) -> str:
    return alias.asname or alias.name.split(".")[0]


def listBoundAliases(statement: ast.stmt) -> set[str]:
    boundNames = set()
    for alias in statement.names:
        boundNames.add(findBoundAlias(alias))
    return boundNames


def formatImportWith(statement: ast.stmt, boundNames: set[str]) -> str:
    # the import statement with only the names in boundNames; "" for none
    aliases = []
    for alias in statement.names:
        if findBoundAlias(alias) in boundNames:
            aliases.append(alias)
    if not aliases:
        return ""
    if isinstance(statement, ast.Import):
        return ast.unparse(ast.Import(aliases))
    fromImport = ast.ImportFrom(statement.module, aliases, statement.level)
    return ast.unparse(fromImport)


def listTopImports(body: list[ast.stmt]) -> list[ast.stmt]:
    imports = []
    for statement in body:
        isImport = isinstance(statement, (ast.Import, ast.ImportFrom))
        if isImport:
            imports.append(statement)
    return imports


def formatNewSource(body: list[ast.stmt], usedNames: set, movedText: str) -> str:
    importLines = []
    for statement in listTopImports(body):
        isFuture = getattr(statement, "module", None) == "__future__"
        if isFuture:
            importLines.append(ast.unparse(statement))
            continue
        importText = formatImportWith(statement, usedNames)
        if importText:
            importLines.append(importText)
    if not importLines:
        return movedText
    return "\n".join(importLines) + "\n\n\n" + movedText


def listDeadImportEdits(
    body: list[ast.stmt], lineStarts: list[int], deadNames: set[str]
) -> list[tuple[int, int, bytes]]:
    edits = []
    for statement in listTopImports(body):
        boundNames = listBoundAliases(statement)
        isUntouched = boundNames.isdisjoint(deadNames)
        if isUntouched:
            continue
        start, end, _ = formatEdit(lineStarts, statement, "")
        newText = formatImportWith(statement, boundNames - deadNames)
        if not newText:
            end = lineStarts[statement.end_lineno]
        edits.append((start, end, newText.encode("utf-8")))
    return edits


def findImportLine(body: list[ast.stmt]) -> int:
    # the line after which the new import goes
    imports = listTopImports(body)
    if imports:
        return imports[-1].end_lineno
    isDocstring = ast.get_docstring(ast.Module(body, [])) is not None
    if isDocstring:
        return body[0].end_lineno
    return 0


def findNextCode(sourceBytes: bytes, lineNumber: int) -> int:
    # the byte offset of the next line with code; the blank lines before it go too
    lineStarts = listLineStarts(sourceBytes)
    lines = sourceBytes.splitlines()
    while lineNumber < len(lines):
        if lines[lineNumber].strip():
            break
        lineNumber += 1
    return lineStarts[lineNumber]


def formatOldSource(
    sourceBytes: bytes, body: list, movedSpan: tuple, importText: str, deadNames: set
) -> bytes:
    lineStarts = listLineStarts(sourceBytes)
    startLine, endLine = movedSpan
    edits = listDeadImportEdits(body, lineStarts, deadNames)
    edits.append((lineStarts[startLine - 1], findNextCode(sourceBytes, endLine), b""))
    if importText:
        importLine = findImportLine(body)
        if importLine == 0:
            importText += "\n\n"
        offset = lineStarts[importLine]
        edits.append((offset, offset, importText.encode("utf-8")))
    newBytes = applyEdits(sourceBytes, edits)
    return newBytes.rstrip() + b"\n"


def formatMovedText(sourceBytes: bytes, moved: list) -> tuple[str, tuple[int, int]]:
    lines = sourceBytes.decode("utf-8").splitlines()
    startLine = findStartLine(moved[0], lines)
    endLine = moved[-1].end_lineno
    movedText = "\n".join(lines[startLine - 1 : endLine]) + "\n"
    return movedText, (startLine, endLine)


def formatOldImportText(keptNames: set[str], newPath: Path) -> str:
    if not keptNames:
        return ""
    prefix = ""
    isPackage = newPath.with_name("__init__.py").exists()
    if isPackage:
        prefix = "."
    return f"from {prefix}{newPath.stem} import {', '.join(sorted(keptNames))}\n"


def listFunctionNames(functions: list) -> set[str]:
    functionNames = set()
    for function in functions:
        functionNames.add(function.name)
    return functionNames


def formatOwnSources(
    sourceBytes: bytes, paths: tuple, moved: list, staying: list, takenNames: set
) -> dict[Path, bytes]:
    # paths: the cut file, then the new file
    oldPath, newPath = paths
    body = ast.parse(sourceBytes).body
    movedText, movedSpan = formatMovedText(sourceBytes, moved)
    usedByStaying = listUsedNames(staying)
    usedByMoved = listUsedNames(moved)
    keptNames = listFunctionNames(moved) & usedByStaying
    importText = formatOldImportText(keptNames, newPath)
    deadNames = usedByMoved - usedByStaying - takenNames
    oldBytes = formatOldSource(sourceBytes, body, movedSpan, importText, deadNames)
    # a string cannot use an import, so the new file imports only the names that the moved code reads
    namesReadByMoved = listUsedNames(moved, isStringCounted=False)
    # newText = formatNewSource(body, usedByMoved, movedText)
    newText = formatNewSource(body, namesReadByMoved, movedText)
    return {oldPath: oldBytes, newPath: newText.encode("utf-8")}
