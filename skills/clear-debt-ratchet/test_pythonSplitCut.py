import ast

from pythonSplitCut import findCutIndex


def test_the_cut_takes_the_last_function_that_fits():
    source = "def first():\n    pass\n\n\ndef last():\n    pass\n"
    lines = source.splitlines()
    assert findCutIndex(ast.parse(source).body, lines, 7) == 1


def test_a_decorated_function_does_not_move():
    source = "def first():\n    pass\n\n\n@cached\ndef last():\n    pass\n"
    lines = source.splitlines()
    assert findCutIndex(ast.parse(source).body, lines, 7) == 0
