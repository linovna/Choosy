#!/usr/bin/env bash
# Writes the page of a round of drafts: skin-concepts/tools/draft.sh skin-concepts/round-9.ts skin-concepts/round-9.html
# The draft is copied into frontend/src for a moment, so that it imports the skins as the app does, then bundled and run with node.
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work" "$root/frontend/src/zz-draft.ts"' EXIT
cp "$1" "$root/frontend/src/zz-draft.ts"
cat > "$work/rd.config.mjs" <<F
export default { input: "$root/frontend/src/zz-draft.ts", platform: "node", resolve: { alias: { "@": "$root/frontend/src" } }, output: { file: "$work/out.mjs", format: "esm" } };
F
(cd "$root/frontend" && ./node_modules/.bin/rolldown -c "$work/rd.config.mjs" >/dev/null)
node "$work/out.mjs" "$(realpath -m "$2")" "${@:3}"
