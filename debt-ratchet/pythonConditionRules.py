import ast

from pythonSource import DebtMessage, SourceFile, buildNodeMessage


def listNodesOfType(root: ast.AST, nodeType) -> list:
    matchedNodes = []
    for node in ast.walk(root):
        if isinstance(node, nodeType):
            matchedNodes.append(node)
    return matchedNodes


def listUniqueNodes(roots: list, nodeType) -> list:
    seenNodeIds = set()
    uniqueNodes = []
    for root in roots:
        for node in listNodesOfType(root, nodeType):
            isSeen = id(node) in seenNodeIds
            if not isSeen:
                seenNodeIds.add(id(node))
                uniqueNodes.append(node)
    return uniqueNodes


def listConditionTests(tree: ast.Module, statementType) -> list[ast.expr]:
    conditionTests = []
    for statement in listNodesOfType(tree, statementType):
        conditionTests.append(statement.test)
    return conditionTests


def listBooleanMessages(source: SourceFile) -> list[dict]:
    text = DebtMessage.NamedBoolean
    roots = listConditionTests(source.tree, ast.If | ast.While)
    for inlineFunction in listNodesOfType(source.tree, ast.Lambda):
        roots.append(inlineFunction.body)
    messages = []
    for node in listUniqueNodes(roots, ast.BoolOp):
        messages.append(buildNodeMessage(source, node, text))
    return messages


def listConditionCallMessages(source: SourceFile) -> list[dict]:
    text = DebtMessage.OneCallInIf
    messages = []
    for node in listNodesOfType(source.tree, ast.If):
        calls = listNodesOfType(node.test, ast.Call)
        if len(calls) >= 2:
            messages.append(buildNodeMessage(source, node, text))
    return messages


def isRegexCall(call: ast.Call) -> bool:
    if not isinstance(call.func, ast.Attribute):
        return False
    return call.func.attr in ["match", "search", "fullmatch", "findall"]


def listRegexMessages(source: SourceFile) -> list[dict]:
    text = DebtMessage.NameRegex
    roots = listConditionTests(source.tree, ast.If | ast.While | ast.IfExp)
    roots.extend(listNodesOfType(source.tree, ast.BoolOp))
    messages = []
    for call in listUniqueNodes(roots, ast.Call):
        isFlaggedCall = isRegexCall(call)
        if isFlaggedCall:
            messages.append(buildNodeMessage(source, call, text))
    return messages
