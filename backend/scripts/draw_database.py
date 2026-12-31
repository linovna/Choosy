"""Draws the database for people, in `docs/database.html`, to run again after a change to a table:

    python -m scripts.draw_database

Everything it says is written elsewhere: the tables, their links and what each one is in `app/models`, the notes of the
columns and the verbs of the links in the diagram of `backend/README.md`. `tests/test_readme.py` checks that it is up to
date.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from sqlalchemy import Table, UniqueConstraint

import app.models  # noqa: F401
from app.db.base import Base

README = Path(__file__).parents[1] / "README.md"
PAGE = Path(__file__).parents[2] / "docs" / "database.html"

THEMES = {
    "Rankings": "playlist playlist_track comparison final_comparison playlist_cover album track album_ranking"
    " deezer_playlist",
    "People": "app_user friendship block report put_away user_skin feedback apple_account device told_notice"
    " rate_limit",
    "Groups": "people_group people_group_member people_group_music people_group_invite",
    "Invitations": "invite invite_answer invite_ask",
    "Tastes": "taste_space taste_person taste_track",
    "Days": "home_day played_day featured activity past_day origin deezer_opening",
}


def draw() -> str:
    readme = README.read_text()
    notes = {
        (table, name): (kind, note or "")
        for table, columns in re.findall(r"^    (\w+) \{\n(.*?)^    \}", readme, re.MULTILINE | re.DOTALL)
        for kind, name, note in re.findall(r'^ {8}(\w+) (\w+)[^"\n]*(?:"(.*)")?$', columns, re.MULTILINE)
    }
    # Two tables may be linked twice: the verb is then "blocks, is blocked", in the order of the columns.
    verbs = {
        (one, many): verb.strip('"').split(", ")
        for one, many, verb in re.findall(r"^    (\w+) \S+--\S+ (\w+) : (.+)$", readme, re.MULTILINE)
    }
    said = {
        mapper.local_table.name: re.sub(r"\s+", " ", mapper.class_.__doc__ or "").strip().replace("`", "")
        for mapper in Base.registry.mappers
    }

    tables: dict[str, dict] = {}
    links: list[list] = []
    for theme, names in THEMES.items():
        for name in names.split():
            table = Base.metadata.tables[name]
            tables[name] = {
                "z": theme.lower(),
                "d": said[name],
                "c": [
                    [c.name, notes[name, c.name][0], _marks(table, c), notes[name, c.name][1]] for c in table.columns
                ],
            }
            nth: dict[str, int] = {}
            for constraint in sorted(
                table.foreign_key_constraints,
                key=lambda each: [c.name for c in table.columns].index(each.column_keys[-1]),
            ):
                # Of a key of two columns, the one that is not already a link of its own.
                element = constraint.elements[-1]
                one, column = element.target_fullname.split(".")
                words = verbs[one, name]
                verb = words[min(nth.get(one, 0), len(words) - 1)]
                nth[one] = nth.get(one, 0) + 1
                is_alone = {element.parent.name} == {c.name for c in table.primary_key}
                links.append(
                    [
                        one,
                        column,
                        name,
                        element.parent.name,
                        verb,
                        int(is_alone),
                        int(bool(element.parent.nullable)),
                        (constraint.ondelete or "").upper(),
                    ]
                )
    if missing := Base.metadata.tables.keys() - tables.keys():
        raise SystemExit(f"Give a theme to {', '.join(sorted(missing))}")
    links.append(
        [
            "deezer_playlist",
            "deezer_playlist_id",
            "playlist",
            "deezer_playlist_id",
            *verbs["deezer_playlist", "playlist"],
            0,
            1,
            "LOOSE",
        ]
    )

    page = Path(__file__).with_suffix(".html").read_text()
    for mark, value in (("TABLES", tables), ("LINKS", links), ("THEMES", {theme.lower(): theme for theme in THEMES})):
        page = page.replace(
            f"/*{mark}*/", json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
        )
    return page


def _marks(table: Table, column) -> str:
    """P for the primary key, F for a foreign one, U when no two rows have the same, N when it may be null."""
    alone = [index.columns for index in table.indexes if index.unique] + [
        c.columns for c in table.constraints if isinstance(c, UniqueConstraint)
    ]
    is_unique = column.unique or any([c.name for c in columns] == [column.name] for columns in alone)
    marks = (
        ("P", column.primary_key),
        ("F", bool(column.foreign_keys)),
        ("U", is_unique and not column.primary_key),
        ("N", column.nullable),
    )
    return "".join(mark for mark, is_on in marks if is_on)


if __name__ == "__main__":
    PAGE.write_text(draw())
