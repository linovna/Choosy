"""What the versions of the mobile app already installed count on. A phone may keep one for months: until `OLDEST_APP`
leaves it behind, a route only grows.

When a version is published, `python -m app.core.app_contract` keeps the routes as they are that day, and
`tests/test_app_contract.py` compares from then on."""

import json
from pathlib import Path
from typing import Any

PUBLISHED = Path(__file__).parents[2] / "app_contract.json"
# The mobile app has no admin pages.
LEFT_OUT = "/api/v1/admin"

Schema = dict[str, Any]


def _whole(schema: Any, among: Schema, inside: tuple[str, ...] = ()) -> Any:
    """With each named schema in place of its name."""
    if isinstance(schema, list):
        return [_whole(item, among, inside) for item in schema]
    if not isinstance(schema, dict):
        return schema
    if ref := schema.get("$ref"):
        name = ref.rsplit("/", 1)[-1]
        return {} if name in inside else _whole(among[name], among, (*inside, name))
    return {key: _whole(value, among, inside) for key, value in schema.items() if key not in ("title", "description")}


def routes_of(openapi: Schema) -> dict[str, Schema]:
    among = openapi.get("components", {}).get("schemas", {})
    routes: dict[str, Schema] = {}
    for path, methods in openapi["paths"].items():
        if path.startswith(LEFT_OUT):
            continue
        for method, route in methods.items():
            sent = route.get("requestBody", {}).get("content", {}).get("application/json", {}).get("schema", {})
            answer = next((r for code, r in sorted(route["responses"].items()) if code.startswith("2")), {})
            routes[f"{method.upper()} {path}"] = {
                "parameters": {
                    p["name"]: {"required": p.get("required", False), "schema": _whole(p["schema"], among)}
                    for p in route.get("parameters", [])
                },
                "sent": _whole(sent, among),
                "answer": _whole(answer.get("content", {}).get("application/json", {}).get("schema", {}), among),
            }
    return routes


def _kinds(schema: Schema) -> set[str]:
    if choices := schema.get("anyOf"):
        return set().union(*(_kinds(choice) for choice in choices))
    kind = schema.get("type")
    return set(kind) if isinstance(kind, list) else {kind} if kind else set()


def _parts(schema: Schema) -> tuple[Schema, set[str], Schema | None]:
    """The fields, which of them are always there, and what a list is made of."""
    for choice in [schema, *schema.get("anyOf", [])]:
        if "properties" in choice or "items" in choice:
            return choice.get("properties", {}), set(choice.get("required", [])), choice.get("items")
    return {}, set(), None


def _in_answer(where: str, old: Schema, new: Schema) -> list[str]:
    """The app reads it: all it knows is still there, and of the same kind."""
    if _kinds(old) and not _kinds(new) <= _kinds(old):
        return [f"{where} may now be {', '.join(sorted(_kinds(new) - _kinds(old)))}"]
    (old_fields, old_sure, old_items), (new_fields, new_sure, new_items) = _parts(old), _parts(new)
    lost = [f"{where}.{name} is gone" for name in old_fields.keys() - new_fields.keys()]
    lost += [f"{where}.{name} may be missing" for name in (old_sure & new_fields.keys()) - new_sure]
    for name in sorted(old_fields.keys() & new_fields.keys()):
        lost += _in_answer(f"{where}.{name}", old_fields[name], new_fields[name])
    return lost + (_in_answer(f"{where}[]", old_items, new_items) if old_items and new_items else [])


def _in_request(where: str, old: Schema, new: Schema) -> list[str]:
    """The app sends it: nothing more is asked, and what it says is still understood."""
    if not _kinds(old) <= _kinds(new) and _kinds(new):
        return [f"{where} may no longer be {', '.join(sorted(_kinds(old) - _kinds(new)))}"]
    if gone := set(old.get("enum", [])) - set(new.get("enum", old.get("enum", []))):
        return [f"{where} no longer accepts {', '.join(sorted(map(str, gone)))}"]
    (old_fields, old_sure, old_items), (new_fields, new_sure, new_items) = _parts(old), _parts(new)
    lost = [f"{where}.{name} is now needed" for name in new_sure - old_sure]
    for name in sorted(old_fields.keys() & new_fields.keys()):
        lost += _in_request(f"{where}.{name}", old_fields[name], new_fields[name])
    return lost + (_in_request(f"{where}[]", old_items, new_items) if old_items and new_items else [])


def broken(old: dict[str, Schema], new: dict[str, Schema]) -> list[str]:
    """What an installed version would miss."""
    lost: list[str] = []
    for name, was in old.items():
        if name not in new:
            lost.append(f"{name} is gone")
            continue
        now = new[name]
        for parameter, asked in now["parameters"].items():
            before = was["parameters"].get(parameter)
            if asked["required"] and not (before and before["required"]):
                lost.append(f"{name} ?{parameter} is now needed")
            elif before:
                lost += _in_request(f"{name} ?{parameter}", before["schema"], asked["schema"])
        lost += _in_request(f"{name} sent", was["sent"], now["sent"])
        lost += _in_answer(f"{name} answer", was["answer"], now["answer"])
    return sorted(lost)


if __name__ == "__main__":
    from app.main import app

    PUBLISHED.write_text(json.dumps(routes_of(app.openapi()), indent=1, sort_keys=True) + "\n")
