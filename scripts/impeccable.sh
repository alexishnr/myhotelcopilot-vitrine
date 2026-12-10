#!/bin/sh
set -eu

for launcher in ".agents/skills/impeccable/scripts/impeccable" "${CODEX_HOME:-$HOME/.codex}/skills/impeccable/scripts/impeccable"; do
  if [ -f "$launcher" ]; then
    exec sh "$launcher" "$@"
  fi
done

if command -v impeccable >/dev/null 2>&1; then
  exec impeccable "$@"
fi

printf '%s\n' 'Impeccable est requis. Installez la compétence Impeccable dans Codex ou le moteur officiel dans le PATH.' >&2
exit 127
