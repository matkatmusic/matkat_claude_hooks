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
    isFunction = isinstance(statement, (ast.FunctionDef, ast.AsyncFunctionDef))
    if not isFunction:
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


def listAnnotations(node: ast.AST) -> list[ast.expr]:
    annotations = []
    if isinstance(node, ast.arg):
        if node.annotation is not None:
            annotations.append(node.annotation)
    isFunction = isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
    if isFunction:
        if node.returns is not None:
            annotations.append(node.returns)
    if isinstance(node, ast.AnnAssign):
        annotations.append(node.annotation)
    return annotations


def isLiteralName(node: ast.expr) -> bool:
    # Literal, typing.Literal and typing_extensions.Literal
    if isinstance(node, ast.Name):
        return node.id == "Literal"
    if isinstance(node, ast.Attribute):
        return node.attr == "Literal"
    return False


def listAnnotationTexts(node: ast.AST) -> list[str]:
    # the strings of an annotation that name types; the values inside Literal[...] are no type names
    texts = []
    if isinstance(node, ast.Constant):
        if isinstance(node.value, str):
            texts.append(node.value)
    if isinstance(node, ast.Subscript):
        if isLiteralName(node.value):
            return texts
    for child in ast.iter_child_nodes(node):
        texts.extend(listAnnotationTexts(child))
    return texts


def listNamesOfStringAnnotations(node: ast.AST) -> set[str]:
    # the names that the string annotations of this node read
    names = set()
    for annotation in listAnnotations(node):
        for text in listAnnotationTexts(annotation):
            expression = ast.parse(text, mode="eval")
            for name in ast.walk(expression):
                if isinstance(name, ast.Name):
                    names.add(name.id)
    return names


def listUsedNames(statements: list[ast.stmt], isStringCounted: bool = True) -> set[str]:
    # every name the statements read, and each string text unless isStringCounted is False; a string annotation always counts
    usedNames = set()
    for statement in statements:
        for node in ast.walk(statement):
            if isinstance(node, ast.Name):
                usedNames.add(node.id)
            usedNames |= listNamesOfStringAnnotations(node)
            if isStringCounted:
                if isinstance(node, ast.Constant):
                    if isinstance(node.value, str):
                        usedNames.add(node.value)
    return usedNames


def listStayingNames(statements: list[ast.stmt]) -> set[str]:
    # the names that the staying code gives a value, top-level imports not counted
    stayingNames = {"__name__", "globals"}
    for statement in statements:
        isImport = isinstance(statement, (ast.Import, ast.ImportFrom))
        if isImport:
            continue
        isDefinition = isinstance(statement, (ast.FunctionDef, ast.ClassDef, ast.AsyncFunctionDef))
        if isDefinition:
            stayingNames.add(statement.name)
            continue
        for node in ast.walk(statement):
            stayingNames.add(findBoundName(node))
            if isinstance(node, ast.alias):
                stayingNames.add(node.asname or node.name.split(".")[0])
    return stayingNames


def containsCode(statements: list[ast.stmt]) -> bool:
    for statement in statements:
        isImport = isinstance(statement, (ast.Import, ast.ImportFrom))
        if not isImport:
            return True
    return False


def isFreeOfStayingNames(moved: list[ast.stmt], staying: list[ast.stmt]) -> bool:
    movedNames = listUsedNames(moved)
    for statement in moved:
        movedNames.add(statement.name)
        for node in ast.walk(statement):
            if isinstance(node, ast.Global):
                return False
            # a parameter can name a fixture that stays
            if isinstance(node, ast.arg):
                movedNames.add(node.arg)
    return movedNames.isdisjoint(listStayingNames(staying))


def listStatementsWithout(body: list[ast.stmt], removed: list[ast.stmt]) -> list[ast.stmt]:
    remaining = []
    for statement in body:
        if statement not in removed:
            remaining.append(statement)
    return remaining


def listSelfContainedHelpers(body: list[ast.stmt]) -> list[ast.stmt]:
    # the plain functions of a test file that read nothing that must stay; a helper that reads a staying helper stays too
    helpers = []
    for statement in body:
        isHelper = isMovable(statement) and not statement.name.startswith("test_")
        if isHelper:
            helpers.append(statement)
    while True:
        staying = listStatementsWithout(body, helpers)
        freeHelpers = []
        for helper in helpers:
            if isFreeOfStayingNames([helper], staying):
                freeHelpers.append(helper)
        if len(freeHelpers) == len(helpers):
            return helpers
        helpers = freeHelpers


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
