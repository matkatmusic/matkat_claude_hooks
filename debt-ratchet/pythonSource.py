import ast
import dataclasses
import enum
import io
import pathlib
import re
import tokenize


class DebtMessage(enum.StrEnum):
    UseForLoop = "Use a for loop that appends to a named list."
    NameRegex = "Name the regex as a constant and the result as a boolean before the condition."
    NamedBoolean = "One named boolean per side; combine them on their own line."
    TestFileContent = "A test file holds only imports and test_ functions. Write code that one test uses inside that test_ function. Move only code that two or more tests share to a helper file whose first line is # test-helpers."
    OneCallInIf = "Assign the call result to a named variable before the if."
    NameCondition = "Put the condition in a named variable before the if."
    BreakChain = "Break the chain: one call per line into a named variable."
    FunctionName = "Function names need a verb from FUNCTION_VERBS in the eslint.config.js of the debt-ratchet folder."
    InlineFunction = "Pass a named function, not an inline one."
    TooLong = "Function '{name}' has too many lines ({lineCount}). Maximum allowed is {maxLines}."
    GlobalVariable = "No global variables: move the value into a function, or into a static member of a class that has a private constructor and a getInstance() method."
    TopLevelCode = 'Write code inside functions. The top level allows only imports, type, function and class declarations, and one `if __name__ == "__main__":` block that calls main().'
    ShebangMain = "A file with a #! first line needs a main() function."
    FileName = 'The filename "{name}" does not match the "CAMEL_CASE" pattern'
    Uninitialized = "Variable '{name}' should be initialized on declaration."


@dataclasses.dataclass
class SourceFile:
    path: pathlib.Path
    text: str
    lines: list[str]
    tree: ast.Module


def readSourceFile(filePath: str) -> SourceFile:
    path = pathlib.Path(filePath)
    # text = path.read_text(encoding="utf-8-sig")
    with tokenize.open(path) as file:
        text = file.read()
    lines = re.split(r"\r\n|\r|\n", text)
    tree = ast.parse(text, filename=filePath)
    return SourceFile(path, text, lines, tree)


def computeColumn(lineText: str, byteOffset: int) -> int:
    lineBytes = lineText.encode("utf-8")
    textBefore = lineBytes[:byteOffset].decode("utf-8")
    return len(textBefore) + 1


def buildNodeMessage(source: SourceFile, node: ast.AST, text: str) -> dict:
    lineText = source.lines[node.lineno - 1]
    endLineText = source.lines[node.end_lineno - 1]
    return {
        "line": node.lineno,
        "column": computeColumn(lineText, node.col_offset),
        "endColumn": computeColumn(endLineText, node.end_col_offset),
        "message": str(text),
    }


def findNameToken(source: SourceFile, node: ast.AST) -> tokenize.TokenInfo:
    textFromNode = "\n".join(source.lines[node.lineno - 1 :])
    reader = io.StringIO(textFromNode).readline
    tokens = tokenize.generate_tokens(reader)
    for token in tokens:
        if token.string == "def":
            return next(tokens)


def listNoqaLineNumbers(text: str) -> set[int]:
    lineNumbers = set()
    reader = io.StringIO(text).readline
    barePattern = getBareNoqaPattern()
    for token in tokenize.generate_tokens(reader):
        isComment = token.type == tokenize.COMMENT
        if isComment:
            isBareNoqa = barePattern.search(token.string)
            if isBareNoqa:
                lineNumbers.add(token.start[0])
    return lineNumbers


def getBareNoqaPattern() -> re.Pattern[str]:
    return re.compile(r"#\s*noqa(?!\s*:)", re.IGNORECASE)
