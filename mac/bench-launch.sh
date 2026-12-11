#!/usr/bin/env bash
# Times Dynadoro's launch: the click (or process start) → each milestone → window visible, as medians over several runs.
#   mac/bench-launch.sh [app] [runs] [pages]
#   app    the .app to time (default dist/Dynadoro.app)
#   runs   timed launches after one warm-up (default 8)
#   pages  "real" copies your pages and state into the scratch home (default), or a number to
#          generate that many sample pages instead
# Each run uses its own scratch home (CFFIXED_USER_HOME), so your real Dynadoro, its data and its
# window position are never touched. The window does appear briefly each run.
set -euo pipefail
cd "$(dirname "$0")/.."
APP="${1:-dist/Dynadoro.app}"; RUNS="${2:-8}"; PAGES="${3:-real}"
BIN="$APP/Contents/MacOS/Dynadoro"
[ -x "$BIN" ] || { echo "No app at $APP (run ./build.sh)"; exit 1; }
HOME_DIR="$(mktemp -d "${TMPDIR:-/tmp}/dynadoro-bench.XXXXXX")"
SUP="$HOME_DIR/Library/Application Support/Tempo"; DOCS="$HOME_DIR/Documents/Dynadoro"   # the data folder kept its pre-2.7 name
mkdir -p "$SUP" "$DOCS"

if [ "$PAGES" = "real" ]; then
  REAL_SUP="$HOME/Library/Application Support/Tempo"
  REAL_PAGES="$HOME/Library/Mobile Documents/com~apple~CloudDocs/Dynadoro"; [ -d "$REAL_PAGES" ] || REAL_PAGES="$HOME/Documents/Dynadoro"
  # The copy reads pages from the scratch Documents/Dynadoro, whatever folder the real state names.
  python3 -I - "$REAL_SUP/state.json" "$SUP/state.json" <<'PY'
import json, sys
s = json.load(open(sys.argv[1])); s.pop("folder", None)
json.dump(s, open(sys.argv[2], "w"))
PY
  cp "$REAL_PAGES"/*.md "$DOCS"/ 2>/dev/null || true
else
  for i in $(seq 1 "$PAGES"); do
    { printf -- "---\ntempo: 1\nid: bench%d\nkind: plan\n---\n" "$i"
      for j in $(seq 1 40); do printf "Step %d of page %d - 25\n  a note under step %d\n" "$j" "$i" "$j"; done; } > "$DOCS/Bench $i.md"
  done
fi

APP_ABS="$(cd "$(dirname "$APP")" && pwd)/$(basename "$APP")"
# Only the copies this script started: they're the ones running with its scratch home (never your own Dynadoro).
ours() { for p in $(pgrep -f "MacOS/Dynadoro"); do ps eww -o command= -p "$p" 2>/dev/null | grep -qF "CFFIXED_USER_HOME=$HOME_DIR" && echo "$p"; done; true; }
stop_ours() {
  local p; for p in $(ours); do kill "$p" 2>/dev/null || true; done
  for _ in $(seq 1 40); do [ -z "$(ours)" ] && break; sleep 0.05; done
}
trap 'stop_ours; rm -rf "$HOME_DIR"' EXIT
# By default each run goes through LaunchServices (`open`), as a click in the Dock or Finder does, and times are
# counted from just before the launch. BENCH_LAUNCH=exec starts the binary directly and counts from process start.
run() {
  local out; out="$(mktemp)"
  if [ "${BENCH_LAUNCH:-open}" = "exec" ]; then
    CFFIXED_USER_HOME="$HOME_DIR" TEMPO_TRACE=1 "$BIN" > "$out" 2>/dev/null &
  else
    open -n --stdout "$out" --stderr /dev/null --env CFFIXED_USER_HOME="$HOME_DIR" --env TEMPO_TRACE=1 \
      --env TEMPO_TRACE_T0="$(perl -MTime::HiRes=time -e 'printf "%.6f", time')" "$APP_ABS"
  fi
  # The menu bar panel loads last; a locked or hidden screen paints nothing, so "ready" waits for the 1.5s fallback.
  for _ in $(seq 1 100); do grep -q "pop loaded" "$out" && break; sleep 0.05; done
  stop_ours
  cat "$out"; rm -f "$out"
}

echo "Timing $APP (${BENCH_LAUNCH:-open}), $RUNS runs, pages: $PAGES ($(ls "$DOCS" | wc -l | tr -d ' ') files)"
run > /dev/null # warm-up: first launch after a build pays for signature checks and cold caches
ALL="$(mktemp)"
for i in $(seq 1 "$RUNS"); do run | sed "s/^/$i /" >> "$ALL"; done
# Median of each milestone (ms since the launch), in the order they happen.
awk '$2=="trace" { k=$4; for (i=5;i<=NF;i++) k=k" "$i; if (k ~ /^ready/) { print > "/dev/stderr" ; k="ready" }
       if (!(k in n)) order[++m]=k; v[k, ++n[k]]=$3 }
     END { for (o=1;o<=m;o++) { k=order[o]; c=n[k]; for(i=1;i<=c;i++) a[i]=v[k,i];
             for(i=1;i<=c;i++) for(j=i+1;j<=c;j++) if (a[j]<a[i]) { t=a[i]; a[i]=a[j]; a[j]=t }
             printf "  %-20s %7.1f ms   (min %.1f, max %.1f, n=%d)\n", k, (c%2 ? a[(c+1)/2] : (a[c/2]+a[c/2+1])/2), a[1], a[c], c } }' "$ALL" 2>"$ALL.page"
echo "  page marks (ms since navigation start), last run:"; tail -1 "$ALL.page" | sed 's/.*page:/   /'
rm -f "$ALL" "$ALL.page"
