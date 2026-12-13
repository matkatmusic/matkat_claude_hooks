import ast

from pythonSource import DebtMessage, SourceFile, buildNodeMessage


def listExemptStatementIds(tree: ast.Module) -> set[int]:
    statementIds = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Module | ast.ClassDef):
            for statement in node.body:
                statementIds.add(id(statement))
    return statementIds


def listDeclarationMessages(source: SourceFile) -> list[dict]:
    exemptStatementIds = listExemptStatementIds(source.tree)
    messages = []
    for node in ast.walk(source.tree):
        if isinstance(node, ast.AnnAssign):
            isWithoutValue = node.value is None
            if isWithoutValue:
                if isinstance(node.target, ast.Name):
                    if id(node) not in exemptStatementIds:
                        text = DebtMessage.Uninitialized.format(name=node.target.id)
                        messages.append(buildNodeMessage(source, node, text))
    return messages
