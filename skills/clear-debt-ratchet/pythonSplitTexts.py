import ast
from pathlib import Path

from pythonImportEdits import applyEdits, formatEdit, listLineStarts
from pythonSplitCut import findStartLine, isMainBlock, listUsedNames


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


def formatImportInsertEdit(
    body: list, lineStarts: list[int], importText: str
) -> tuple[int, int, bytes]:
    importLine = findImportLine(body)
    if importLine == 0:
        importText += "\n\n"
    offset = lineStarts[importLine]
    return (offset, offset, importText.encode("utf-8"))


def formatOldSource(
    sourceBytes: bytes, body: list, oldEdits: dict, importText: str, deadNames: set
) -> bytes:
    # oldEdits: movedSpans (start line, end line) that leave the file; commentedLines get a "# " prefix
    lineStarts = listLineStarts(sourceBytes)
    edits = listDeadImportEdits(body, lineStarts, deadNames)
    for startLine, endLine in oldEdits["movedSpans"]:
        edits.append((lineStarts[startLine - 1], findNextCode(sourceBytes, endLine), b""))
    for lineNumber in oldEdits["commentedLines"]:
        edits.append((lineStarts[lineNumber - 1], lineStarts[lineNumber - 1], b"# "))
    if importText:
        edits.append(formatImportInsertEdit(body, lineStarts, importText))
    newBytes = applyEdits(sourceBytes, edits)
    return newBytes.rstrip() + b"\n"


def formatMovedText(sourceBytes: bytes, moved: list) -> tuple[str, tuple[int, int]]:
    lines = sourceBytes.decode("utf-8").splitlines()
    startLine = findStartLine(moved[0], lines)
    endLine = moved[-1].end_lineno
    movedText = "\n".join(lines[startLine - 1 : endLine]) + "\n"
    return movedText, (startLine, endLine)


def listMovedRuns(body: list, moved: list) -> list[list]:
    # each run of moved statements that touch each other in the file
    movedStartLines = set()
    for statement in moved:
        movedStartLines.add(statement.lineno)
    runs = []
    wasMoved = False
    for statement in body:
        # body and moved come from two parses of the file, so the nodes match by line
        isMoved = statement.lineno in movedStartLines
        if isMoved and not wasMoved:
            runs.append([])
        if isMoved:
            runs[-1].append(statement)
        wasMoved = isMoved
    return runs


def formatMovedTexts(sourceBytes: bytes, body: list, moved: list) -> tuple[str, list]:
    texts = []
    spans = []
    for run in listMovedRuns(body, moved):
        runText, runSpan = formatMovedText(sourceBytes, run)
        texts.append(runText)
        spans.append(runSpan)
    return "\n\n".join(texts), spans


def isCallOfName(statement: ast.stmt, names: set[str]) -> bool:
    if not isinstance(statement, ast.Expr):
        return False
    if not isinstance(statement.value, ast.Call):
        return False
    isNameCall = isinstance(statement.value.func, ast.Name)
    return isNameCall and statement.value.func.id in names


def listMainBlockCalls(staying: list, names: set[str]) -> list[ast.stmt]:
    calls = []
    for statement in staying:
        if not isMainBlock(statement):
            continue
        for inner in statement.body:
            if isCallOfName(inner, names):
                calls.append(inner)
    return calls


def listNamesUsedBesidesCalls(staying: list, calls: list) -> set[str]:
    # the calls are excluded, so a name that only they read is not a use
    callNameNodes = set()
    for call in calls:
        callNameNodes.add(id(call.value.func))
    usedNames = set()
    for statement in staying:
        for node in ast.walk(statement):
            if isinstance(node, ast.Name):
                if id(node) not in callNameNodes:
                    usedNames.add(node.id)
            if isinstance(node, ast.Constant):
                if isinstance(node.value, str):
                    usedNames.add(node.value)
    return usedNames


def listCommentedTestCalls(staying: list, moved: list) -> list[ast.stmt]:
    # the main block calls of moved tests; a test file must not import a test of another file
    testNames = set()
    for name in listFunctionNames(moved):
        if name.startswith("test_"):
            testNames.add(name)
    calls = listMainBlockCalls(staying, testNames)
    usedBesidesCalls = listNamesUsedBesidesCalls(staying, calls)
    commentedCalls = []
    for call in calls:
        if call.value.func.id not in usedBesidesCalls:
            commentedCalls.append(call)
    return commentedCalls


def containsEmptiedElseBlock(staying: list, moved: list) -> bool:
    # with an else or elif the if line stays: no code left is a syntax error, only prints show a false success
    commentedCalls = listCommentedTestCalls(staying, moved)
    for statement in staying:
        if not isMainBlock(statement) or not statement.orelse:
            continue
        commentedCount = 0
        otherCount = 0
        for inner in statement.body:
            if inner in commentedCalls:
                commentedCount += 1
            elif not isCallOfName(inner, {"print"}):
                otherCount += 1
        if commentedCount > 0 and otherCount == 0:
            return True
    return False


def listCommentedLines(staying: list, commentedCalls: list) -> list[int]:
    lines = []
    for call in commentedCalls:
        lines.extend(range(call.lineno, call.end_lineno + 1))
    for statement in staying:
        if not isMainBlock(statement):
            continue
        # isAllCommented = len(commentedCalls) == len(statement.body)
        # if isAllCommented:
        #     # a main block with no code left would be a syntax error
        #     lines.append(statement.lineno)
        lines.extend(listEmptiedBlockLines(statement, commentedCalls))
    return lines


def listEmptiedBlockLines(block: ast.If, commentedCalls: list) -> list[int]:
    # with no test call left the prints go too, so no "all tests passed" shows; an empty block is a syntax error
    printCalls = []
    for inner in block.body:
        isPrint = isCallOfName(inner, {"print"})
        if isPrint:
            printCalls.append(inner)
    isEmptied = len(commentedCalls) + len(printCalls) == len(block.body)
    isTestless = isEmptied and commentedCalls
    if not isTestless or block.orelse:
        return []
    lines = [block.lineno]
    for call in printCalls:
        lines.extend(range(call.lineno, call.end_lineno + 1))
    return lines


# def formatOldImportText(keptNames: set[str], newPath: Path) -> str:
def formatOldImportText(keptNames: set[str], newPath: Path, stayingReads: set[str]) -> str:
    if not keptNames:
        return ""
    prefix = ""
    isPackage = newPath.with_name("__init__.py").exists()
    if isPackage:
        prefix = "."
    # ruff removes an import that only other files or a string read
    # return f"from {prefix}{newPath.stem} import {', '.join(sorted(keptNames))}\n"
    suffix = "" if keptNames <= stayingReads else "  # noqa: F401"
    return f"from {prefix}{newPath.stem} import {', '.join(sorted(keptNames))}{suffix}\n"


def formatStringReadImports(body: list[ast.stmt], names: set[str]) -> str:
    # the imports that only a string reads: no rewrite reaches a string
    lines = ""
    for statement in listTopImports(body):
        importText = formatImportWith(statement, names)
        if importText:
            lines += f"{importText}  # noqa: F401\n"
    return lines


def listMovedImportNames(sourceBytes: bytes, moved: list, staying: list) -> set[str]:
    # imported names that only the moved code reads: ruff removes them from the cut file
    importedNames = set()
    for statement in listTopImports(ast.parse(sourceBytes).body):
        importedNames |= listBoundAliases(statement)
    usedByMoved = listUsedNames(moved, isStringCounted=False)
    usedByStaying = listUsedNames(staying, isStringCounted=False)
    return (importedNames & usedByMoved) - usedByStaying


def listFunctionNames(functions: list) -> set[str]:
    functionNames = set()
    for function in functions:
        # functionNames.add(function.name)
        # a moved constant has no .name
        for node in [function, *getattr(function, "targets", []), getattr(function, "target", None)]:
            functionNames.add(getattr(node, "name", getattr(node, "id", None)))
    functionNames.discard(None)
    return functionNames


def listKeptNames(moved: list, staying: list, commentedCalls: list) -> set[str]:
    # the moved names that the staying code still reads, but not the tests that only a commented call reads
    keptNames = listFunctionNames(moved) & listUsedNames(staying)
    for call in commentedCalls:
        keptNames.discard(call.value.func.id)
    return keptNames


def formatNewFileText(body: list, moved: list, movedText: str) -> str:
    # a string cannot use an import, so the new file imports only the names that the moved code reads
    namesReadByMoved = listUsedNames(moved, isStringCounted=False)
    # newText = formatNewSource(body, usedByMoved, movedText)
    return formatNewSource(body, namesReadByMoved, movedText)


def formatKeptImports(sourceBytes: bytes, newPath: Path, statements: tuple, usedOnModule: set) -> tuple[str, set]:
    # the imports the cut file keeps, and the imported names that only a string reads
    moved, staying, commentedCalls = statements
    keptNames = listKeptNames(moved, staying, commentedCalls)
    keptNames |= listFunctionNames(moved) & usedOnModule
    stringImportNames = listMovedImportNames(sourceBytes, moved, staying) & usedOnModule
    importText = formatOldImportText(keptNames, newPath, listUsedNames(staying, isStringCounted=False))
    importText += formatStringReadImports(ast.parse(sourceBytes).body, stringImportNames)
    return importText, stringImportNames


# def formatOwnSources(
#     sourceBytes: bytes, paths: tuple, moved: list, staying: list, takenNames: set
def formatOwnSources(
    sourceBytes: bytes, paths: tuple, moved: list, staying: list, takenNames: set, usedOnModule: set = frozenset()
) -> dict[Path, bytes]:
    # paths: the cut file, then the new file. usedOnModule: names other files use on the module, so they stay
    oldPath, newPath = paths
    body = ast.parse(sourceBytes).body
    movedText, movedSpans = formatMovedTexts(sourceBytes, body, moved)
    usedByMoved = listUsedNames(moved)
    commentedCalls = listCommentedTestCalls(staying, moved)
    # keptNames = listKeptNames(moved, staying, commentedCalls)
    # keptNames |= listFunctionNames(moved) & usedOnModule
    # importText = formatOldImportText(keptNames, newPath)
    importText, stringImportNames = formatKeptImports(sourceBytes, newPath, (moved, staying, commentedCalls), usedOnModule)
    # deadNames = usedByMoved - listUsedNames(staying) - takenNames
    deadNames = (usedByMoved - listUsedNames(staying) - takenNames) | stringImportNames
    oldEdits = {"movedSpans": movedSpans, "commentedLines": listCommentedLines(staying, commentedCalls)}
    oldBytes = formatOldSource(sourceBytes, body, oldEdits, importText, deadNames)
    # newText = formatNewFileText(body, moved, movedText)
    # return {oldPath: oldBytes, newPath: newText.encode("utf-8")}
    return {oldPath: oldBytes, newPath: formatNewFileText(body, moved, movedText).encode("utf-8")}
