import ast

from pythonNameChecks import findBoundName


def isMainBlock(statement: ast.stmt) -> bool:
    if not isinstance(statement, ast.If):
        return False
    testText = ast.unparse(statement.test)
    return testText == "__name__ == '__main__'"


def findMovedEnd(body: list[ast.stmt]) -> int:
    if body:
        isMain = isMainBlock(body[-1])
        if isMain:
            return len(body) - 1
    return len(body)


def isMovable(statement: ast.stmt) -> bool:
    if not isinstance(statement, (ast.FunctionDef, ast.AsyncFunctionDef)):
        return False
    return not statement.decorator_list


def findStartLine(statement: ast.stmt, lines: list[str]) -> int:
    # the comment lines above a function move with it
    startLine = statement.lineno
    while startLine > 1:
        isComment = lines[startLine - 2].startswith("#")
        if not isComment:
            break
        startLine -= 1
    return startLine


def listUsedNames(statements: list[ast.stmt]) -> set[str]:
    # every name the statements read, and each __all__ text
    usedNames = set()
    for statement in statements:
        for node in ast.walk(statement):
            if isinstance(node, ast.Name):
                usedNames.add(node.id)
            if isinstance(node, ast.Constant):
                if isinstance(node.value, str):
                    usedNames.add(node.value)
    return usedNames


def listStayingNames(statements: list[ast.stmt]) -> set[str]:
    # the names that the staying code gives a value, top-level imports not counted
    stayingNames = {"__name__", "globals"}
    for statement in statements:
        if isinstance(statement, (ast.Import, ast.ImportFrom)):
            continue
        if isinstance(statement, (ast.FunctionDef, ast.ClassDef, ast.AsyncFunctionDef)):
            stayingNames.add(statement.name)
            continue
        for node in ast.walk(statement):
            stayingNames.add(findBoundName(node))
            if isinstance(node, ast.alias):
                stayingNames.add(node.asname or node.name.split(".")[0])
    return stayingNames


def containsCode(statements: list[ast.stmt]) -> bool:
    for statement in statements:
        if not isinstance(statement, (ast.Import, ast.ImportFrom)):
            return True
    return False


def isFreeOfStayingNames(moved: list[ast.stmt], staying: list[ast.stmt]) -> bool:
    movedNames = listUsedNames(moved)
    for statement in moved:
        movedNames.add(statement.name)
        for node in ast.walk(statement):
            if isinstance(node, ast.Global):
                return False
    return movedNames.isdisjoint(listStayingNames(staying))


def countKeptLines(lines: list[str], startLine: int) -> int:
    # the lines above the cut, without the blank lines at their end
    keptCount = startLine - 1
    while keptCount > 0:
        isBlank = not lines[keptCount - 1].strip()
        if not isBlank:
            break
        keptCount -= 1
    return keptCount


def countMainLines(body: list[ast.stmt], movedEnd: int, lines: list[str]) -> int:
    if movedEnd == len(body):
        return 0
    # 2: the blank lines above the main block
    return len(lines) - body[movedEnd].lineno + 1 + 2


def isSafeCut(body: list[ast.stmt], index: int, movedEnd: int) -> bool:
    hasCode = containsCode(body[:index])
    if not hasCode:
        return False
    staying = body[:index] + body[movedEnd:]
    return isFreeOfStayingNames(body[index:movedEnd], staying)


def findCutIndex(body: list[ast.stmt], lines: list[str], maxFileLines: int) -> int:
    # the last cut that fits and needs nothing from the staying code; 0: no cut
    movedEnd = findMovedEnd(body)
    mainLines = countMainLines(body, movedEnd, lines)
    for index in range(movedEnd - 1, 0, -1):
        isFunction = isMovable(body[index])
        if not isFunction:
            break
        startLine = findStartLine(body[index], lines)
        # 2: the new import line and the blank line under it
        keptLines = countKeptLines(lines, startLine) + mainLines + 2
        if keptLines <= maxFileLines:
            isSafe = isSafeCut(body, index, movedEnd)
            if isSafe:
                return index
    return 0
