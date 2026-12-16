"""Writes the pages of docs/ranking/pages/ from the bodies of this folder and the documents of docs/ranking/.

    python3 docs/ranking/pages/source/build.py

The documents are the source of every figure. A body says where things go:
    {{notes:ratings.md#stability}}            the whole section of a document, folded; `,open` unfolds it
    {{table:ratings.md#stability:0|Caption}}  one table, always visible
    {{fig:name|Caption}}                      a figure drawn by the script of the page
    {{ref:name}}                              its number
data.json holds what the documents only summarise: the whole curves of the same runs, between their columns.
A script reads a table with tab("ratings.md#stability:0"), so that a chart cannot disagree with its document.
The build fails if a section of a document is on no page, or on two.
"""

import base64
import html
import json
import re
from pathlib import Path

SOURCE = Path(__file__).parent
PAGES, DOCS = SOURCE.parent, SOURCE.parent.parent
TITLES = {
    "1-overview": "Ranking by duels",
    "2-ratings": "From answers to ratings",
    "3-answers-and-duels": "What to ask, and how to answer",
    "4-time-and-people": "Time, people and cost",
}
HOME = {  # the page that holds each document
    "README.md": "1-overview",
    "method.md": "1-overview",
    "ratings.md": "2-ratings",
    "answers.md": "3-answers-and-duels",
    "duels.md": "3-answers-and-duels",
    "time-and-people.md": "4-time-and-people",
    "building.md": "4-time-and-people",
}

FONTS = {  # Computer Modern Unicode, reduced to the characters used; its licence is in fonts/OFL.txt
    "regular": "",
    "italic": "font-style: italic;",
    "bold": "font-weight: 700;",
    "mono": "",
}


def slug(title: str) -> str:
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", title)
    return re.sub(r"[^\w\- ]", "", re.sub(r"[`*]", "", text).strip().lower()).replace(" ", "-")


def anchor(doc: str, name: str) -> str:
    return f"{doc.removesuffix('.md').lower()}-{name}"


def target(link: str, doc: str) -> str:
    """A link written in a document, as seen from a page."""
    if link.startswith("http"):
        return link
    path, _, name = link.partition("#")
    path = path or doc
    if path in HOME:
        return f"{HOME[path]}.html" + (f"#{anchor(path, name)}" if name else "")
    return f"../{path}" + (f"#{name}" if name else "")


def inline(text: str, doc: str) -> str:
    codes: list[str] = []

    def keep(match: re.Match[str]) -> str:
        codes.append(f"<code>{html.escape(match[1])}</code>")
        return f"\0{len(codes) - 1}\0"

    text = html.escape(re.sub(r"`([^`]+)`", keep, text).replace("\0", "\1"), quote=False)
    text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", lambda m: f'<a href="{target(m[2], doc)}">{m[1]}</a>', text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", text)
    text = re.sub(r"(?<!\*)\*([^*\s][^*]*)\*", r"<i>\1</i>", text)
    return re.sub("\1(\\d+)\1", lambda m: codes[int(m[1])], text)


def cells(line: str) -> list[str]:
    return [c.strip() for c in line.strip().strip("|").split("|")] if line.strip() != "|" else []


def table(lines: list[str], doc: str) -> str:
    head, rows = cells(lines[0]), [cells(line) for line in lines[2:]]
    top = "".join(f"<th>{inline(c, doc)}</th>" for c in head)
    body = "".join("<tr>" + "".join(f"<td>{inline(c, doc)}</td>" for c in row) + "</tr>" for row in rows)
    return f'<div class="scroll"><table><thead><tr>{top}</tr></thead><tbody>{body}</tbody></table></div>'


def render(lines: list[str], doc: str) -> str:
    """The part of Markdown that the documents use."""
    out: list[str] = []
    i = 0
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            i += 1
        elif line.startswith("```"):
            end = next(j for j in range(i + 1, len(lines)) if lines[j].startswith("```"))
            out.append(f"<pre>{html.escape(chr(10).join(lines[i + 1 : end]))}</pre>")
            i = end + 1
        elif match := re.match(r"(#+) (.+)", line):
            level = min(6, len(match[1]) + 1)
            out.append(f'<h{level} id="{anchor(doc, slug(match[2]))}">{inline(match[2], doc)}</h{level}>')
            i += 1
        elif line.startswith("|"):
            end = i
            while end < len(lines) and lines[end].startswith("|"):
                end += 1
            out.append(table(lines[i:end], doc))
            i = end
        elif match := re.match(r"(- |\d+\. )", line):
            kind, items = ("ul" if match[1] == "- " else "ol"), []
            while i < len(lines) and (re.match(r"(- |\d+\. )", lines[i]) or lines[i].startswith("  ") or not lines[i]):
                if re.match(r"(- |\d+\. )", lines[i]):
                    items.append([re.sub(r"^(- |\d+\. )", "", lines[i])])
                else:
                    items[-1].append(re.sub(r"^ {2,3}", "", lines[i]))
                i += 1
            body = "".join(f"<li>{item(it, doc)}</li>" for it in items)
            out.append(f"<{kind}>{body}</{kind}>")
        else:
            end = i
            while end < len(lines) and lines[end].strip() and not re.match(r"(\||#|```|- |\d+\. )", lines[end]):
                end += 1
            end = max(end, i + 1)
            out.append(f"<p>{inline(' '.join(s.strip() for s in lines[i:end]), doc)}</p>")
            i = end
    return "\n".join(out)


def item(lines: list[str], doc: str) -> str:
    first = next((i for i, line in enumerate(lines) if not line or line.startswith("|")), len(lines))
    return inline(" ".join(s.strip() for s in lines[:first]), doc) + render(lines[first:], doc)


def sections(doc: str) -> dict[str, list[str]]:
    """Each second-level section of a document, and what comes before the first one as "intro"."""
    found, name, code = {"intro": []}, "intro", False
    for line in (DOCS / doc).read_text().splitlines():
        code ^= line.startswith("```")
        if line.startswith("## ") and not code:
            name = slug(line[3:])
            found[name] = []
        if not line.startswith("# ") or code:
            found[name].append(line)
    return found


def tables(doc: str) -> dict[str, list[str]]:
    """Each table of a document, named by the closest heading above it and its rank under it."""
    found: dict[str, list[str]] = {}
    name, rank, inside = "intro", 0, False
    for line in (DOCS / doc).read_text().splitlines():
        line = line.removeprefix("  ") if line.startswith("  |") else line
        if re.match(r"#{2,} ", line):
            name, rank = slug(line.lstrip("# ")), 0
        if line.startswith("|"):
            if not inside:
                key = f"{doc}#{name}:{rank}"
                found[key], rank = [], rank + 1
            found[key].append(line)
        inside = line.startswith("|")
    return found


def build() -> None:
    parts = {doc: sections(doc) for doc in HOME}
    grids = {key: value for doc in HOME for key, value in tables(doc).items()}
    unused = {(doc, name) for doc, found in parts.items() for name in found}
    style = (SOURCE / "style.css").read_text()
    for file, look in FONTS.items():
        if (font := SOURCE / "fonts" / f"{file}.woff2").exists():
            family = "Article Mono" if file == "mono" else "Article"
            data = base64.b64encode(font.read_bytes()).decode()
            style = (
                f'@font-face {{ font-family: "{family}"; {look} src: url(data:font/woff2;base64,{data}); }}\n{style}'
            )
    library = (SOURCE / "charts.js").read_text()
    runs = json.loads((SOURCE / "data.json").read_text())

    for page, title in TITLES.items():
        body = (SOURCE / f"{page}.html").read_text()
        script = (SOURCE / f"{page}.js").read_text()
        figures = {name: rank for rank, name in enumerate(re.findall(r"\{\{fig:([\w-]+)", body), 1)}
        count = 0

        def notes(match: re.Match[str]) -> str:
            doc, _, name = match[1].partition("#")
            unused.remove((doc, name))
            lines = parts[doc][name]
            title = (DOCS / doc).read_text().partition("\n")[0].removeprefix("# ")
            heading = lines[0][3:] if name != "intro" else f"{title}, introduction"
            where = f'<a href="../{doc}">{doc}</a>'
            return (
                f'<details class="notes" id="{anchor(doc, name)}"{" open" if match[2] else ""}><summary>'
                f"In full: {inline(heading, doc)}</summary>"
                f"{render(lines[1:] if name != 'intro' else lines, doc)}"
                f'<p class="source">From {where}</p></details>'
            )

        def grid(match: re.Match[str]) -> str:
            nonlocal count
            count += 1
            doc = match[1].partition("#")[0]
            return (
                f'<figure class="grid"><figcaption><b>Table {count}.</b> {match[2]}</figcaption>'
                f"{table(grids[match[1]], doc)}</figure>"
            )

        def figure(match: re.Match[str], figures: dict[str, int] = figures) -> str:
            return (
                f'<figure id="fig-{match[1]}"><div class="controls"></div><div class="plot"></div>'
                f"<figcaption><b>Figure {figures[match[1]]}.</b> {match[2]}</figcaption></figure>"
            )

        body = re.sub(r"\{\{notes:([^},]+)(,open)?\}\}", notes, body)
        body = re.sub(r"\{\{table:([^|}]+)\|(.*?)\}\}", grid, body, flags=re.S)
        body = re.sub(r"\{\{fig:([\w-]+)\|(.*?)\}\}", figure, body, flags=re.S)
        body = re.sub(r"\{\{ref:([\w-]+)\}\}", lambda m, n=figures: f'<a href="#fig-{m[1]}">Figure {n[m[1]]}</a>', body)
        heads = re.findall(r'<h2 id="([^"]+)">(.*?)</h2>', body)
        body = re.sub(r'<h2 id="', '<h2 class="numbered" id="', body)
        contents = "".join(f'<li><a href="#{name}">{text}</a></li>' for name, text in heads)
        links = "".join(
            f'<a href="{name}.html"{" aria-current=page" if name == page else ""}>{text}</a>'
            for name, text in TITLES.items()
        )
        used = {key: {"head": cells(grids[key][0]), "rows": [cells(r) for r in grids[key][2:]]}
                for key in sorted(set(re.findall(r'tab\("([^"]+)"\)', script)))}  # fmt: skip
        data = json.dumps(used, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
        detail = {key: value for key, value in runs.items() if f"RUNS.{key}" in script}
        detail_text = json.dumps(detail, separators=(",", ":"))
        body = body.replace("{{contents}}", f'<nav class="contents" aria-label="Contents"><ol>{contents}</ol></nav>')
        (PAGES / f"{page}.html").write_text(
            "<!DOCTYPE html>\n<!-- Written by source/build.py: change the sources, not this file. -->\n"
            '<html lang="en"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width, initial-scale=1">'
            f"<title>{title} · Ranking research</title>\n<style>\n{style}</style></head>\n<body>\n"
            f'<nav class="pages" aria-label="Pages">{links}</nav>\n<main>\n{body}</main>\n'
            f'<div id="tip" role="status" hidden></div>\n<script>\nconst TABLES = {data}, RUNS = {detail_text};\n'
            f"{library}\n{script}</script>\n"
            "</body></html>\n"
        )
    if unused:
        raise SystemExit(f"On no page: {sorted(unused)}")


if __name__ == "__main__":
    build()
