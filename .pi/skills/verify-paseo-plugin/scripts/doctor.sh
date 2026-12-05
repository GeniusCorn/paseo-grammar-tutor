#!/usr/bin/env bash
# Read-only health check for the disposable verification stack.
# Run from the repo root on the host (the machine with paseo and Chromium).
set -u
H=/tmp/paseo-verify-home
PORT=16767
CHROME_PORT=19222
ROOT=$(pwd)
fail=0
ok() { printf 'PASS  %s\n' "$*"; }
bad() { printf 'FAIL  %s\n' "$*"; fail=1; }

command -v paseo >/dev/null || bad "paseo CLI not on PATH"
command -v node >/dev/null || bad "node not on PATH"

# The daemon must be the disposable one, never ~/.paseo.
if status=$(paseo --home "$H" daemon status --json 2>/dev/null); then
  home=$(printf '%s' "$status" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).home))")
  listen=$(printf '%s' "$status" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).listen ?? ''))")
  [ "$home" = "$H" ] && ok "daemon home is $H" || bad "daemon home is $home, expected $H"
  [ "$listen" = "127.0.0.1:$PORT" ] && ok "daemon listens on $listen" || bad "daemon listen is '$listen', expected 127.0.0.1:$PORT"
else
  bad "disposable daemon not running (launch it with tmux_run, see SKILL.md)"
fi

if body=$(curl -fsS --max-time 5 "http://127.0.0.1:$PORT/" 2>/dev/null) && printf '%s' "$body" | grep -q "<title>Paseo</title>"; then
  ok "web UI served at http://127.0.0.1:$PORT/"
else
  bad "web UI not served at http://127.0.0.1:$PORT/"
fi

if plugins=$(paseo --home "$H" plugin ls --json 2>/dev/null); then
  line=$(printf '%s' "$plugins" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const p=JSON.parse(s).find(x=>x.id==='paseo-grammar-tutor'); console.log(p ? p.status+' '+p.enabled : 'missing')})")
  [ "$line" = "running true" ] && ok "plugin paseo-grammar-tutor is running" || bad "plugin paseo-grammar-tutor is '$line', expected 'running true'"
else
  bad "cannot list plugins for $H"
fi

if curl -fsS --max-time 5 "http://127.0.0.1:$CHROME_PORT/json/version" >/dev/null 2>&1; then
  ok "headless Chrome debug port $CHROME_PORT is up"
else
  bad "headless Chrome debug port $CHROME_PORT is down"
fi

required=$(node -e "const p=require('$ROOT/paseo-plugin.json'); console.log(p.requirements?.paseo ?? '')")
installed=$(paseo --version 2>/dev/null)
required_base=${required#>=}
if [ -n "$required_base" ]; then
  lowest=$(printf '%s\n%s\n' "$required_base" "$installed" | sort -V | head -1)
  [ "$lowest" = "$required_base" ] && ok "paseo $installed satisfies $required" || bad "paseo $installed does not satisfy $required"
else
  bad "paseo-plugin.json has no requirements.paseo"
fi

exit "$fail"
