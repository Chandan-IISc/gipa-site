#!/usr/bin/env bash
# Refresh the raw channel data from YouTube and rebuild data/lectures/lectures-data.json.
#
#   bash tools/lectures/fetch_channel.sh
#
# Needs yt-dlp (https://github.com/yt-dlp/yt-dlp):   pip install yt-dlp     (or: brew install yt-dlp)
# The channel listing and the playlists are re-read every time (a few minutes); the slow part, the
# per-video details (description, dates), is fetched only for videos that are new since the last run.
#
# Safety: if YouTube returns a much smaller listing than last time (rate limit, network trouble), the
# old data is kept and the script stops, so a bad run cannot wipe out the index.
set -euo pipefail
cd "$(dirname "$0")"
INDEX="${INDEX:-../../data/lectures/lectures-data.json}"     # where the page reads the library from

YT="${YTDLP:-yt-dlp}"
CHANNEL="https://www.youtube.com/@GIPALiveEvents"
DATA=data
WORK="$(mktemp -d)"
mkdir -p "$DATA"
trap 'rm -rf "$WORK"' EXIT
command -v "$YT" >/dev/null || { echo "yt-dlp not found. Install it with: pip install yt-dlp"; exit 1; }
# keep the previous index, so that at the end we can say which videos are new
cp "$INDEX" "$WORK/previous-index.json" 2>/dev/null || echo '{}' > "$WORK/previous-index.json"

# keep NEW only if it has at least 90% as many lines as OLD (or OLD does not exist yet)
accept() {  # accept NEW OLD
  local new="$1" old="$2" n o
  n=$(wc -l < "$new" | tr -d ' ')
  if [ "$n" -eq 0 ]; then echo "   !! $(basename "$old"): empty result, keeping the old file"; return 1; fi
  if [ -s "$old" ]; then
    o=$(wc -l < "$old" | tr -d ' ')
    if [ $((n * 10)) -lt $((o * 9)) ]; then
      echo "   !! $(basename "$old"): only $n lines (was $o), keeping the old file"; return 1
    fi
  fi
  mv "$new" "$old"
}

echo "1/4  listing videos, live streams and playlists…"
"$YT" --flat-playlist --print '%(id)s\t%(title)s\t%(duration)s\t%(view_count)s' "$CHANNEL/videos"  > "$WORK/videos.tsv"
"$YT" --flat-playlist --print '%(id)s\t%(title)s\t%(duration)s\t%(view_count)s' "$CHANNEL/streams" > "$WORK/streams.tsv"
"$YT" --flat-playlist --print '%(id)s\t%(title)s\t%(playlist_count)s'            "$CHANNEL/playlists" > "$WORK/playlists.tsv"
accept "$WORK/videos.tsv"    "$DATA/videos.tsv"    || exit 1
accept "$WORK/streams.tsv"   "$DATA/streams.tsv"   || exit 1
accept "$WORK/playlists.tsv" "$DATA/playlists.tsv" || exit 1

echo "2/4  reading every playlist (this is what gives us speaker and series)…"
mkdir -p "$WORK/pl"
sed -E 's/[[:space:]\\].*$//' "$DATA/playlists.tsv" | grep -v '^$' > "$WORK/plids.txt"
export YT WORK
xargs -P 8 -n 1 sh -c '"$YT" --flat-playlist --ignore-errors --print "%(playlist_id)s|||%(playlist_title)s|||%(id)s|||%(playlist_index)s" "https://www.youtube.com/playlist?list=$0" > "$WORK/pl/$0.txt" 2>/dev/null || true' < "$WORK/plids.txt"
cat "$WORK"/pl/*.txt > "$WORK/playlist_items.txt"
accept "$WORK/playlist_items.txt" "$DATA/playlist_items.txt" || exit 1

echo "3/4  fetching details (description, dates, views) for NEW videos only…"
touch "$DATA/meta.jsonl"
python3 - "$DATA" "$WORK" <<'PY'
import json, re, sys
data, work = sys.argv[1:3]
# A video whose details were saved while it was still upcoming or live has stale details (no duration,
# no final date), so it counts as "not seen yet" and is fetched again until it has aired.
UNFINISHED = {"is_upcoming", "is_live", "post_live"}
have = set()
for l in open(f"{data}/meta.jsonl", encoding="utf-8"):
    try:
        d = json.loads(l)
    except ValueError:
        continue
    if d.get("id") and d.get("live_status") not in UNFINISHED:
        have.add(d["id"])
ids = []
for f in ("videos.tsv", "streams.tsv"):
    for l in open(f"{data}/{f}", encoding="utf-8"):
        vid = re.split(r"\\t|\t", l.rstrip("\n"))[0]
        if vid and vid not in have: ids.append(vid)
ids = list(dict.fromkeys(ids))
open(f"{work}/new_ids.txt", "w").write("\n".join(ids) + ("\n" if ids else ""))
print(f"   {len(ids)} videos to fetch ({len(have)} already have details)")
PY
if [ -s "$WORK/new_ids.txt" ]; then
  mkdir -p "$WORK/chunks" "$WORK/meta"
  split -l 25 -a 4 "$WORK/new_ids.txt" "$WORK/chunks/c_"
  ls "$WORK"/chunks/c_* | xargs -P 6 -n 1 sh -c '
    b=$(basename "$0")
    urls=$(sed "s#^#https://www.youtube.com/watch?v=#" "$0")
    "$YT" --skip-download --no-warnings --ignore-errors --sleep-requests 0.3 \
      --print "%(.{id,title,upload_date,timestamp,duration,view_count,like_count,description,language,live_status,tags})j" $urls \
      > "$WORK/meta/$b.jsonl" 2>/dev/null || true'
  cat "$WORK"/meta/*.jsonl >> "$DATA/meta.jsonl" 2>/dev/null || true
fi

echo "4/4  building the index…"
python3 build_index.py --out "$INDEX"
python3 whats_new.py "$WORK/previous-index.json" "$INDEX"
echo "Done. The lecture library is up to date."
