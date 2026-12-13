import ast

from listPythonValues import listExportedValues


def test_a_top_level_value_has_its_name_and_lines():
    # a two line assignment
    tree = ast.parse("TOTALS = [\n    1]\n")
    # firstLine and lastLine match
    expected = [{"name": "TOTALS", "firstLine": 1, "lastLine": 2}]
    assert listExportedValues(tree) == expected


def test_a_lambda_and_a_private_name_are_not_values():
    # f = lambda: 1 and _x = 1
    tree = ast.parse("f = lambda: 1\n_x = 1\n")
    # exportedValues is empty
    assert listExportedValues(tree) == []


def test_an_annotation_is_a_value_only_when_it_has_one():
    # one annotation without a value, and one with a value
    tree = ast.parse("LIMIT: int\nSTEP: int = 1\n")
    expected = [{"name": "STEP", "firstLine": 2, "lastLine": 2}]
    assert listExportedValues(tree) == expected
