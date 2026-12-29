import re
from pathlib import Path

import pytest

import app.models  # noqa: F401
from app.db.base import Base
from scripts.draw_database import PAGE, draw

README = Path(__file__).parents[1] / "README.md"


def test_the_diagram_has_every_table_and_every_column():
    blocks = re.findall(r"^    (\w+) \{\n(.*?)^    \}", README.read_text(), re.MULTILINE | re.DOTALL)
    drawn = {name: set(re.findall(r"^ {8}\w+ (\w+)", columns, re.MULTILINE)) for name, columns in blocks}
    assert drawn == {table.name: {column.name for column in table.columns} for table in Base.metadata.sorted_tables}


@pytest.mark.skipif(not PAGE.exists(), reason="the container of the backend has not the documents")
def test_the_page_of_the_database_is_up_to_date():
    assert PAGE.read_text() == draw(), "run python -m scripts.draw_database"
