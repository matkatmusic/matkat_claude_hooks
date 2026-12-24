import ast
import re

from pythonSource import DebtMessage, SourceFile, buildNodeMessage, findNameToken


def getVerbNamePattern(functionVerbs: list[str]) -> re.Pattern[str]:
    verbs = "|".join(functionVerbs)
    # return re.compile(rf"^([a-z0-9]+_)?({verbs})([A-Z0-9_]|$)")
    return re.compile(rf"^([a-z0-9]+_)?({verbs})([A-Z0-9][a-zA-Z0-9]*)?$")


def getDoubleUnderscorePattern() -> re.Pattern[str]:
    return re.compile(r"^__\w+__$")


def getTestNamePattern() -> re.Pattern[str]:
    return re.compile(r"^test_\w+$")


def getLastNamePart(decorator: ast.expr) -> str:
    if isinstance(decorator, ast.Name):
        return decorator.id
    if isinstance(decorator, ast.Attribute):
        return decorator.attr
    return ""


def containsPropertyDecorator(node: ast.AST, decoratorNames: list[str]) -> bool:
    for decorator in getattr(node, "decorator_list", []):
        lastName = getLastNamePart(decorator)
        if lastName in decoratorNames:
            return True
    return False


def matchAllowedPattern(name: str, patterns: list[str]) -> bool:
    for pattern in patterns:
        isMatch = re.match(pattern, name)
        if isMatch:
            return True
    return False


def isExemptName(name: str, node: ast.AST, request: dict) -> bool:
    allowedNames = request["allowedNames"]
    isDoubleUnderscore = getDoubleUnderscorePattern().match(name)
    if isDoubleUnderscore:
        return True
    if request["isTestFile"]:
        isTestName = getTestNamePattern().match(name)
        if isTestName:
            return True
    if name in allowedNames["functionNames"]:
        return True
    isPatternName = matchAllowedPattern(name, allowedNames["functionNamePatterns"])
    if isPatternName:
        return True
    return containsPropertyDecorator(node, allowedNames["propertyDecorators"])


def isFlaggedName(name: str, node: ast.AST, request: dict) -> bool:
    pattern = getVerbNamePattern(request["functionVerbs"])
    isVerbName = pattern.match(name.lstrip("_"))
    if isVerbName:
        return False
    return not isExemptName(name, node, request)


def buildNameMessage(source: SourceFile, node: ast.FunctionDef | ast.AsyncFunctionDef) -> dict:
    # lineText = source.lines[node.lineno - 1]
    # keywordStart = lineText.index("def ", node.col_offset)
    # nameStart = lineText.index(node.name, keywordStart + len("def "))
    # column = nameStart + 1
    # endColumn = column + len(node.name)
    nameToken = findNameToken(source, node)
    message = str(DebtMessage.FunctionName)
    return {
        "line": node.lineno + nameToken.start[0] - 1,
        "column": nameToken.start[1] + 1,
        "endColumn": nameToken.end[1] + 1,
        "message": message,
    }


def listLambdaNameMessages(source: SourceFile, node: ast.Assign, request: dict) -> list[dict]:
    if len(node.targets) != 1:
        return []
    target = node.targets[0]
    if not isinstance(target, ast.Name):
        return []
    if not isinstance(node.value, ast.Lambda):
        return []
    isFlagged = isFlaggedName(target.id, node, request)
    if not isFlagged:
        return []
    return [buildNodeMessage(source, target, DebtMessage.FunctionName)]


def getBaseName(base: ast.expr) -> str:
    if isinstance(base, ast.Subscript):
        return getLastNamePart(base.value)
    return getLastNamePart(base)


def listBaseNames(classNode: ast.ClassDef) -> list[str]:
    baseNames = []
    for base in classNode.bases:
        baseNames.append(getBaseName(base))
    return baseNames


def listClassBases(source: SourceFile) -> list[dict]:
    classes = []
    for node in ast.walk(source.tree):
        if isinstance(node, ast.ClassDef):
            classes.append({"name": node.name, "bases": listBaseNames(node)})
    return classes


def buildFunctionDefinition(source: SourceFile, node: ast.FunctionDef | ast.AsyncFunctionDef, className: str | None) -> dict:
    nameToken = findNameToken(source, node)
    return {"name": node.name, "line": node.lineno + nameToken.start[0] - 1, "className": className}


def collectMethodClassNames(tree: ast.Module) -> dict[int, str]:
    classNames = {}
    for node in ast.walk(tree):
        if not isinstance(node, ast.ClassDef):
            continue
        for member in node.body:
            classNames[id(member)] = node.name
    return classNames


# A setter, a deleter and an overload signature are parts of one function.
def isFunctionPart(node: ast.FunctionDef | ast.AsyncFunctionDef) -> bool:
    return containsPropertyDecorator(node, ["setter", "deleter", "overload"])


def listSourceDefinitions(source: SourceFile) -> list[dict]:
    classNames = collectMethodClassNames(source.tree)
    definitions = []
    for node in ast.walk(source.tree):
        isFunction = isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef)
        if isFunction:
            if not isFunctionPart(node):
                definitions.append(buildFunctionDefinition(source, node, classNames.get(id(node))))
        if isinstance(node, ast.Assign):
            definitions.extend(listLambdaDefinitions(node, classNames.get(id(node))))
    return definitions


def listLambdaDefinitions(node: ast.Assign, className: str | None) -> list[dict]:
    if not isinstance(node.value, ast.Lambda):
        return []
    definitions = []
    for target in node.targets:
        if isinstance(target, ast.Name):
            definitions.append({"name": target.id, "line": target.lineno, "className": className})
    return definitions


def listNameMessages(source: SourceFile, request: dict) -> list[dict]:
    messages = []
    for node in ast.walk(source.tree):
        isFunction = isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef)
        if isFunction:
            isFlagged = isFlaggedName(node.name, node, request)
            if isFlagged:
                messages.append(buildNameMessage(source, node))
        if isinstance(node, ast.Assign):
            messages.extend(listLambdaNameMessages(source, node, request))
    return messages
