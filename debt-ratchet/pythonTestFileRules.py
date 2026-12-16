import ast

from pythonModuleRules import isDocstring, listStatementMessages
from pythonSource import DebtMessage, SourceFile, buildNodeMessage


def isAllowedStatement(index: int, statement: ast.stmt) -> bool:
    if isinstance(statement, ast.Import | ast.ImportFrom):
        return True
    isFunction = isinstance(statement, ast.FunctionDef | ast.AsyncFunctionDef)
    if isFunction:
        return statement.name.startswith("test_")
    return isDocstring(index, statement)


def listRefusedMessages(source: SourceFile, statement: ast.stmt) -> list[dict]:
    text = DebtMessage.TestFileContent
    messages = [buildNodeMessage(source, statement, text)]
    if isinstance(statement, ast.Assign | ast.AnnAssign):
        messages.extend(listStatementMessages(source, statement))
    return messages


def listTestFileMessages(source: SourceFile, request: dict) -> list[dict]:
    messages = []
    if not request["isTestFile"]:
        return messages
    for index, statement in enumerate(source.tree.body):
        isAllowed = isAllowedStatement(index, statement)
        if not isAllowed:
            messages.extend(listRefusedMessages(source, statement))
    return messages
