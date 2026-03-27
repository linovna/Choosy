#!/usr/bin/env bash
# Initialize PostgreSQL schema (Alembic migrations).
#
# - Uses repo-root .venv so pip does not touch the system Python (avoids PEP 668
#   "externally-managed-environment" on Debian/Ubuntu/WSL).
# - Invokes the Alembic CLI as "python -m alembic" with an explicit alembic.ini
#   path so the migration tool is never confused with the ./alembic/ directory.
#
# Prerequisites:
# - Postgres reachable; DATABASE_URL in repo-root .env (loaded by alembic/env.py)
#   or exported in the shell.
# - On Debian/Ubuntu/WSL, `python3 -m venv` needs the venv package:
#     sudo apt update && sudo apt install -y python3-venv
#   (or python3.12-venv etc. to match your `python3 --version`).
#
# Usage (from repo root or anywhere):
#   ./scripts/init-db.sh

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

VENV="${ROOT}/.venv"
PY="${VENV}/bin/python"
PIP="${VENV}/bin/pip"

if ! command -v python3 >/dev/null 2>&1; then
  echo "error: python3 not found" >&2
  exit 1
fi

# Drop broken/partial venv (e.g. failed ensurepip run).
if [ -d "$VENV" ] && { [ ! -x "$PY" ] || [ ! -x "$PIP" ]; }; then
  echo "Removing incomplete .venv (missing python or pip) ..."
  rm -rf "$VENV"
fi

if [ ! -d "$VENV" ]; then
  echo "Creating virtualenv at ${VENV} ..."
  if ! python3 -m venv "$VENV"; then
    rm -rf "$VENV" 2>/dev/null || true
    pyver="$(python3 -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')"
    echo "" >&2
    echo "error: could not create a venv. On Debian/Ubuntu/WSL, ensurepip is often missing until you install:" >&2
    echo "  sudo apt update && sudo apt install -y python3-venv" >&2
    echo "If that does not match your Python, try:" >&2
    echo "  sudo apt install -y python3.${pyver}-venv" >&2
    echo "Then run this script again." >&2
    exit 1
  fi
fi

echo "Installing backend requirements into .venv ..."
"$PIP" install -q -U pip
"$PIP" install -q -r "${ROOT}/backend/requirements.txt"

echo "Applying Alembic migrations ..."
"$PY" -m alembic -c "${ROOT}/alembic.ini" upgrade head

echo "Done. Current revision:"
"$PY" -m alembic -c "${ROOT}/alembic.ini" current
