import re
from pathlib import Path

import app.models  # noqa: F401
from app.db.base import Base

README = Path(__file__).parents[1] / "README.md"


def test_the_diagram_has_every_table_and_every_column():
    blocks = re.findall(r"^    (\w+) \{\n(.*?)^    \}", README.read_text(), re.MULTILINE | re.DOTALL)
    drawn = {name: set(re.findall(r"^ {8}\w+ (\w+)", columns, re.MULTILINE)) for name, columns in blocks}
    assert drawn == {table.name: {column.name for column in table.columns} for table in Base.metadata.sorted_tables}
