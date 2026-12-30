#!/bin/zsh
# Real-browser deal scrape (launchd: com.puffprice.rendered-scrape; first Mac 06:15 + 12:15,
# Pearl Mac 09:15 + 15:15).
# Runs from a dedicated clone at ~/puffprice-scraper — launchd jobs can't read
# ~/Desktop (macOS privacy protection), so the job never touches the working copy.
# Logs to ~/Library/Logs/puffprice-rendered-scrape.log
#
# Hang guard (2026-09-25): every step runs under a wall-clock limit. macOS has
# no GNU `timeout`, so run_with_timeout starts the command in its own process
# group (perl setpgrp + exec) and a watchdog kills the WHOLE group (npx → tsx
# → node → Chrome) with TERM, then KILL, when the limit passes. The scraper
# itself finalizes its scraper_runs row at 12 min and on SIGTERM; the 15 min
# limit here is the backstop if the node process is wedged.
# $HOME/.local/bin comes last: on the Pearl Mac (second NOXX reader, set up
# Dec 30, 2026; Matthew: "Set it up here") Node lives there, not in Homebrew.
# The first Mac finds Homebrew first, as before.
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:$HOME/.local/bin"
cd "$(dirname "$0")/.." || exit 1
echo "=== $(date) === $(pwd)"

run_with_timeout() {
  local secs=$1; shift
  perl -e 'setpgrp(0,0); exec @ARGV or die "exec failed: $!\n"' -- "$@" &
  local pid=$!
  (
    sleep "$secs"
    if kill -0 "$pid" 2>/dev/null; then
      echo "!!! timeout after ${secs}s: $* — killing process group $pid"
      kill -TERM -"$pid" 2>/dev/null
      sleep 20
      kill -KILL -"$pid" 2>/dev/null
    fi
  ) &
  local watchdog=$!
  wait "$pid"
  local rc=$?
  kill "$watchdog" 2>/dev/null
  pkill -P "$watchdog" 2>/dev/null   # the watchdog's sleep
  return $rc
}

# A previous run that is somehow still alive would fight this one for Chrome.
pkill -f "scripts/scrape-rendered-deals.ts" 2>/dev/null && echo "killed a leftover scrape process"

# npm used to rewrite package-lock.json here, which then blocked every later
# `git pull` — the clone sat on Oct 4 code until Nov 10. Throw away any local
# lockfile edit before pulling, and install with `npm ci` (never edits it).
git checkout -q -- package-lock.json 2>/dev/null
run_with_timeout 120 git pull -q --ff-only origin main || echo "git pull failed or timed out (continuing with current checkout)"
echo "code: $(git log --oneline -1)"
run_with_timeout 300 npm ci --include=dev --no-audit --no-fund --silent || echo "npm ci failed or timed out (continuing)"
# 2026-11-19: GitHub Actions now reads every store twice a day
# (.github/workflows/rendered-scrape.yml). The Mac only reads the store whose
# Cloudflare check blocks GitHub's servers but has loaded from the Mac before:
# NOXX East Peoria. One store finishes in under a minute, so a run started on a
# brief wake from sleep no longer dies at the 16-minute deadline (Nov 16-19:
# every Mac run "failed" after ~3,650s of mostly-asleep wall clock).
run_with_timeout 300 npx tsx scripts/scrape-rendered-deals.ts --apply --slug=noxx
echo "exit $?"
