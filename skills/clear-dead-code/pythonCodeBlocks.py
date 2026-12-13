import ast
import re


def addDefinitionName(boundNames: set[str], node: ast.AST) -> None:
    name = getattr(node, "name", None)
    isName = isinstance(name, str)
    if isName:
        boundNames.add(name)


def addBoundName(boundNames: set[str], node: ast.AST) -> None:
    match node:
        case ast.Name(id=name, ctx=ast.Store()) | ast.arg(arg=name):
            boundNames.add(name)
        case ast.alias(name=name, asname=asname):
            boundNames.add((asname or name).split(".")[0])
        case ast.Global(names=names) | ast.Nonlocal(names=names):
            boundNames.update(names)
        case ast.MatchMapping(rest=str(name)):
            boundNames.add(name)
        case _:
            addDefinitionName(boundNames, node)


def listBoundNames(tree: ast.AST) -> set[str]:
    boundNames = set()
    for node in ast.walk(tree):
        addBoundName(boundNames, node)
    return boundNames


def listReadNames(node: ast.AST) -> list[str]:
    match node:
        case ast.Name(id=name):
            return [name]
        case ast.Global(names=names) | ast.Nonlocal(names=names):
            return names
    return []


# unboundNodes = {node.target for node in nodes if isinstance(node, ast.AugAssign)}
# unboundNodes.update(node for node in nodes if isinstance(node, (ast.Global, ast.Nonlocal)))
def listUnboundNodes(nodes: list[ast.AST]) -> set[ast.AST]:
    unboundNodes = set()
    for node in nodes:
        isAugmented = isinstance(node, ast.AugAssign)
        if isAugmented:
            unboundNodes.add(node.target)
        isScopeStatement = isinstance(node, (ast.Global, ast.Nonlocal))
        if isScopeStatement:
            unboundNodes.add(node)
    return unboundNodes


# In a block, "x += 1" and "global x" bind nothing.
def listBlockBoundNames(tree: ast.Module) -> set[str]:
    nodes = list(ast.walk(tree))
    unboundNodes = listUnboundNodes(nodes)
    boundNames = set()
    for node in nodes:
        isBinding = node not in unboundNodes
        if isBinding:
            addBoundName(boundNames, node)
    return boundNames


def computeUnknownReadLine(tree: ast.Module, knownNames: set[str]) -> int:
    allowedNames = knownNames | listBlockBoundNames(tree)
    unknownLines = []
    for node in ast.walk(tree):
        for name in listReadNames(node):
            isUnknown = name not in allowedNames
            if isUnknown:
                unknownLines.append(node.lineno)
    return min(unknownLines, default=0)


def isPlainExpression(statement: ast.stmt) -> bool:
    isExpression = isinstance(statement, ast.Expr)
    if not isExpression:
        return False
    actions = (ast.Call, ast.Await, ast.Yield, ast.YieldFrom)
    for node in ast.walk(statement):
        isAction = isinstance(node, actions)
        if isAction:
            return False
    return True


# "Returns: bool" and "Note: x = 1" are text, but Python reads them as annotations.
def isTextAnnotation(statement: ast.stmt) -> bool:
    match statement:
        case ast.AnnAssign(value=None):
            return True
        case ast.AnnAssign(target=ast.Name(id=name)):
            return re.fullmatch(r"[A-Z][a-z]+", name) is not None
    return False


# A SyntaxError is the answer "this block is not Python".
def parseBlock(blockText: str) -> ast.Module | SyntaxError:
    try:
        return ast.parse(blockText)
    except SyntaxError as fault:
        return fault


def computeTextAnnotationLine(tree: ast.Module) -> int:
    for statement in tree.body:
        isText = isTextAnnotation(statement)
        if isText:
            return statement.lineno
    return 0


def isInertBlock(statements: list[ast.stmt]) -> bool:
    for statement in statements:
        isPlain = isPlainExpression(statement)
        if not isPlain:
            return False
    return True


# 0: the block is code. Else: no block that holds this line is code.
def computeFaultLine(tree: ast.Module | SyntaxError, knownNames: set[str]) -> int:
    isSyntaxFault = isinstance(tree, SyntaxError)
    if isSyntaxFault:
        return max(tree.lineno, 1)
    # isInert = all(isPlainExpression(statement) for statement in tree.body)
    isInert = isInertBlock(tree.body)
    if isInert:
        return 1
    annotationLine = computeTextAnnotationLine(tree)
    hasTextAnnotation = annotationLine > 0
    if hasTextAnnotation:
        return annotationLine
    return computeUnknownReadLine(tree, knownNames)
