import ast

from pythonSource import DebtMessage, SourceFile, buildNodeMessage


def isFunctoolsReduce(func: ast.expr) -> bool:
    if not isinstance(func, ast.Attribute):
        return False
    if func.attr != "reduce":
        return False
    if not isinstance(func.value, ast.Name):
        return False
    return func.value.id == "functools"


def isLoopCall(node: ast.AST) -> bool:
    if not isinstance(node, ast.Call):
        return False
    if isinstance(node.func, ast.Name):
        return node.func.id in ["map", "filter", "reduce"]
    return isFunctoolsReduce(node.func)


def listLoopMessages(source: SourceFile) -> list[dict]:
    comprehensions = ast.ListComp | ast.SetComp | ast.DictComp | ast.GeneratorExp
    text = DebtMessage.UseForLoop
    messages = []
    for node in ast.walk(source.tree):
        if isinstance(node, comprehensions):
            messages.append(buildNodeMessage(source, node, text))
        isFlaggedCall = isLoopCall(node)
        if isFlaggedCall:
            messages.append(buildNodeMessage(source, node, text))
    return messages


def listLambdaMessages(source: SourceFile) -> list[dict]:
    text = DebtMessage.InlineFunction
    messages = []
    for node in ast.walk(source.tree):
        if isinstance(node, ast.Lambda):
            messages.append(buildNodeMessage(source, node, text))
    return messages


def isThirdCallOfChain(node: ast.Call) -> bool:
    if not isinstance(node.func, ast.Attribute):
        return False
    inner = node.func.value
    if not isinstance(inner, ast.Call):
        return False
    if not isinstance(inner.func, ast.Attribute):
        return False
    return isinstance(inner.func.value, ast.Call)


def listChainMessages(source: SourceFile) -> list[dict]:
    text = DebtMessage.BreakChain
    messages = []
    for node in ast.walk(source.tree):
        if isinstance(node, ast.Call):
            isChained = isThirdCallOfChain(node)
            if isChained:
                messages.append(buildNodeMessage(source, node, text))
    return messages
