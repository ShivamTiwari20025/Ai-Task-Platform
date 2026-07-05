"""Pure functions implementing each supported AI task operation.

Kept separate from worker.py so they're trivial to unit test and to extend
with real ML/NLP calls later without touching the queue/consumer logic.
"""


def op_uppercase(text: str) -> str:
    return text.upper()


def op_lowercase(text: str) -> str:
    return text.lower()


def op_reverse(text: str) -> str:
    return text[::-1]


def op_word_count(text: str) -> str:
    count = len(text.split())
    return str(count)


OPERATIONS = {
    "uppercase": op_uppercase,
    "lowercase": op_lowercase,
    "reverse": op_reverse,
    "word_count": op_word_count,
}


def run_operation(operation_type: str, input_text: str) -> str:
    if operation_type not in OPERATIONS:
        raise ValueError(f"Unsupported operation type: {operation_type}")
    return OPERATIONS[operation_type](input_text)
