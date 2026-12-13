# test-helpers


def buildFunctionSource(bodyLineCount: int) -> str:
    lines = ["def getSample():"]
    for lineIndex in range(bodyLineCount):
        lines.append(f"    total{lineIndex} = 0")
    return "\n".join(lines) + "\n"
