from checkPythonDebtTestHelpers import listMessages
from pythonSource import DebtMessage


def test_flags_a_local_declaration_without_a_value():
    # give count: int inside a function
    messages = listMessages("def getSample():\n    count: int\n")
    # assert one message
    declarationText = DebtMessage.Uninitialized.format(name="count")
    assert str(messages).count(declarationText) == 1


def test_allows_a_dataclass_field_without_a_value():
    # give a class with name: str
    source = "def getSample():\n    class Box:\n        name: str\n"
    messages = listMessages(source)
    # assert no Uninitialized message
    declarationText = DebtMessage.Uninitialized.format(name="name")
    assert str(messages).count(declarationText) == 0


def test_flags_a_declaration_under_an_if_in_a_class():
    # give name: str under an if in a class body
    source = (
        "def getSample():\n    class Box:\n        if isReady:\n            name: str\n"
    )
    messages = listMessages(source)
    # assert one message
    declarationText = DebtMessage.Uninitialized.format(name="name")
    assert str(messages).count(declarationText) == 1


def test_leaves_a_module_declaration_to_the_global_variable_rule():
    # give count: int at the top level
    messages = listMessages("count: int\n")
    # assert no Uninitialized message
    declarationText = DebtMessage.Uninitialized.format(name="count")
    assert str(messages).count(declarationText) == 0
