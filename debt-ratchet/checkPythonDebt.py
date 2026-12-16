import json
import sys

from pythonCallRules import listChainMessages, listLambdaMessages, listLoopMessages
from pythonConditionRules import (
    # listBooleanMessages,
    # listConditionCallMessages,
    listConditionSizeMessages,
    listLambdaBooleanMessages,
    listRegexMessages,
)
from pythonDeclarationRules import listDeclarationMessages
from pythonFunctionLength import listLengthMessages
from pythonFunctionRules import listNameMessages
from pythonModuleRules import (
    listFileNameMessages,
    listShebangMessages,
    listTopLevelMessages,
)
from pythonSource import SourceFile, listNoqaLineNumbers, readSourceFile
from pythonTestFileRules import listTestFileMessages


def filterSilencedMessages(messages: list[dict], noqaLineNumbers: set[int]) -> list[dict]:
    keptMessages = []
    for message in messages:
        isFileName = message["message"].startswith("The filename")
        isSilenced = message["line"] in noqaLineNumbers
        if isFileName:
            keptMessages.append(message)
        elif not isSilenced:
            keptMessages.append(message)
    return keptMessages


def collectFunctionMessages(source: SourceFile, request: dict) -> list[dict]:
    messages = listNameMessages(source, request)
    messages.extend(listLengthMessages(source, request))
    return messages


def collectCallMessages(source: SourceFile) -> list[dict]:
    messages = listLoopMessages(source)
    messages.extend(listLambdaMessages(source))
    messages.extend(listChainMessages(source))
    return messages


def collectConditionMessages(source: SourceFile) -> list[dict]:
    # messages = listBooleanMessages(source)
    # messages.extend(listConditionCallMessages(source))
    messages = listLambdaBooleanMessages(source)
    messages.extend(listConditionSizeMessages(source))
    messages.extend(listRegexMessages(source))
    return messages


def collectModuleMessages(source: SourceFile, request: dict) -> list[dict]:
    messages = listTopLevelMessages(source, request)
    messages.extend(listFileNameMessages(source, request))
    messages.extend(listShebangMessages(source, request))
    messages.extend(listTestFileMessages(source, request))
    return messages


def collectDeclarationMessages(source: SourceFile) -> list[dict]:
    return listDeclarationMessages(source)


def collectMessages(source: SourceFile, request: dict) -> list[dict]:
    messages = collectFunctionMessages(source, request)
    messages.extend(collectCallMessages(source))
    messages.extend(collectConditionMessages(source))
    messages.extend(collectModuleMessages(source, request))
    messages.extend(collectDeclarationMessages(source))
    noqaLineNumbers = listNoqaLineNumbers(source.text)
    return filterSilencedMessages(messages, noqaLineNumbers)


def main() -> None:
    requestText = sys.stdin.read()
    request = json.loads(requestText)
    source = readSourceFile(request["file"])
    messages = collectMessages(source, request)
    oneLineText = source.text.replace("\N{LINE SEPARATOR}", " ")
    shownText = oneLineText.replace("\N{PARAGRAPH SEPARATOR}", " ")
    output = json.dumps({"source": shownText, "messages": messages})
    sys.stdout.write(output)


if __name__ == "__main__":
    main()
