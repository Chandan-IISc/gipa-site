#!/usr/bin/env bash
# One command to bring the Lecture library up to date from the GIPA Live Events channel.
#
#   bash tools/lectures/update.sh
#
# It reads the channel, sorts any new videos into the library and rewrites data/lectures/lectures-data.json,
# which is the only file the Resources page needs. Nothing has to be installed first: if yt-dlp is missing,
# a private copy is made in tools/lectures/.venv and kept up to date.
#
# `python3 serve.py` runs this by itself once a day while the site is being served. When the site is on
# another host, run this line from a daily schedule (cron, a GitHub Actions job, ...).
set -euo pipefail
cd "$(dirname "$0")"

# Only one update at a time (the server and a person may both ask). A lock older than 3 hours is stale.
LOCK=.update.lock
if [ -d "$LOCK" ] && [ -n "$(find "$LOCK" -maxdepth 0 -mmin +180 2>/dev/null)" ]; then rmdir "$LOCK" 2>/dev/null || true; fi
if ! mkdir "$LOCK" 2>/dev/null; then echo "Another update is already running."; exit 0; fi
trap 'rmdir "$LOCK" 2>/dev/null || true' EXIT

if command -v yt-dlp >/dev/null 2>&1; then
  YTDLP="$(command -v yt-dlp)"
else
  command -v python3 >/dev/null || { echo "python3 is needed (https://www.python.org/downloads/)"; exit 1; }
  if [ ! -x .venv/bin/python ]; then
    echo "setting up a private yt-dlp in tools/lectures/.venv (one time)…"
    python3 -m venv .venv
  fi
  .venv/bin/python -m pip install --quiet --upgrade yt-dlp
  YTDLP="$PWD/.venv/bin/yt-dlp"
fi
export YTDLP

bash fetch_channel.sh
echo
head -c 3000 out/new_videos.txt || true
