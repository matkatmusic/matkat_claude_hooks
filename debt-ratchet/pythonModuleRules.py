import ast
import re

from pythonSource import DebtMessage, SourceFile, buildNodeMessage


def getCamelCaseNamePattern() -> re.Pattern[str]:
    return re.compile(r"^[a-z][a-zA-Z0-9]*$")


def buildFirstLineMessage(text: str, endColumn: int) -> dict:
    return {"line": 1, "column": 1, "endColumn": endColumn, "message": text}


def listFileNameMessages(source: SourceFile, request: dict) -> list[dict]:
    fileName = source.path.name
    # stem = fileName.split(".")[0]
    stem = fileName.removesuffix(".py")
    if stem in request["allowedNames"]["fileNames"]:
        return []
    testedName = stem.removeprefix("test_")
    isCamelCase = getCamelCaseNamePattern().match(testedName)
    if isCamelCase:
        return []
    text = DebtMessage.FileName.format(name=fileName)
    return [buildFirstLineMessage(text, 1)]


def containsMainFunction(tree: ast.Module) -> bool:
    for statement in tree.body:
        isFunction = isinstance(statement, ast.FunctionDef | ast.AsyncFunctionDef)
        if isFunction:
            if statement.name == "main":
                return True
    return False


def listShebangMessages(source: SourceFile, request: dict) -> list[dict]:
    if request["isTestFile"]:
        return []
    hasShebang = source.text.startswith("#!")
    if not hasShebang:
        return []
    hasMain = containsMainFunction(source.tree)
    if hasMain:
        return []
    return [buildFirstLineMessage(str(DebtMessage.ShebangMain), 3)]


def isMainComparison(test: ast.expr) -> bool:
    if isinstance(test, ast.Compare):
        if isinstance(test.left, ast.Name):
            if test.left.id == "__name__":
                if len(test.ops) == 1:
                    if isinstance(test.ops[0], ast.Eq):
                        comparator = test.comparators[0]
                        if isinstance(comparator, ast.Constant):
                            return comparator.value == "__main__"
    return False


def isMainGuard(statement: ast.stmt) -> bool:
    if isinstance(statement, ast.If):
        if not statement.orelse:
            return isMainComparison(statement.test)
    return False


def isAllowedGuardStatement(statement: ast.stmt) -> bool:
    if isinstance(statement, ast.Expr):
        call = statement.value
        if isinstance(call, ast.Call):
            if isinstance(call.func, ast.Name):
                return call.func.id == "main"
    return False


def isDocstring(index: int, statement: ast.stmt) -> bool:
    if index == 0:
        if isinstance(statement, ast.Expr):
            if isinstance(statement.value, ast.Constant):
                return isinstance(statement.value.value, str)
    return False


def isExportList(statement: ast.Assign | ast.AnnAssign) -> bool:
    if isinstance(statement, ast.AnnAssign):
        targets = [statement.target]
    else:
        targets = statement.targets
    if len(targets) == 1:
        if isinstance(targets[0], ast.Name):
            return targets[0].id == "__all__"
    return False


def listStatementMessages(source: SourceFile, statement: ast.stmt) -> list[dict]:
    isImport = isinstance(statement, ast.Import | ast.ImportFrom | ast.TypeAlias)
    if isImport:
        return []
    isDefinition = isinstance(statement, ast.FunctionDef | ast.AsyncFunctionDef | ast.ClassDef)
    if isDefinition:
        return []
    if isinstance(statement, ast.Assign | ast.AnnAssign):
        isExport = isExportList(statement)
        if isExport:
            return []
        text = DebtMessage.GlobalVariable
        return [buildNodeMessage(source, statement, text)]
    return [buildNodeMessage(source, statement, DebtMessage.TopLevelCode)]


def listGuardMessages(source: SourceFile, guard: ast.If) -> list[dict]:
    messages = []
    for statement in guard.body:
        isAllowed = isAllowedGuardStatement(statement)
        if not isAllowed:
            text = DebtMessage.TopLevelCode
            messages.append(buildNodeMessage(source, statement, text))
    return messages


def listTopLevelMessages(source: SourceFile, request: dict) -> list[dict]:
    messages = []
    if request["isTestFile"]:
        return messages
    for index, statement in enumerate(source.tree.body):
        isModuleDocstring = isDocstring(index, statement)
        isGuard = isMainGuard(statement)
        if isGuard:
            messages.extend(listGuardMessages(source, statement))
        elif not isModuleDocstring:
            messages.extend(listStatementMessages(source, statement))
    return messages
