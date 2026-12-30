# Lecture library: how it is built and kept up to date

The library on the Resources page (YouTube Channel tab) is an index of the GIPA Live Events channel. Nothing runs on a server:
the page reads one file, `data/lectures/lectures-data.json`, and filters it in the visitor's browser. Everything in this folder
(`tools/lectures/`) exists to rebuild that file.

## Keeping it up to date

* **By itself.** `python3 serve.py` runs `update.sh` in the background once the index is more than 20 hours old (log: `out/daily.log`).
* **By hand.** `bash tools/lectures/update.sh`. It makes its own yt-dlp in `.venv` the first time. It lists the channel and every
  playlist (a few minutes), fetches details only for videos it has not seen, rebuilds the index, and writes `out/new_videos.txt`
  (what was added) and one line in `out/update_log.txt`.
* **On a GitHub Pages repository.** `.github/workflows/refresh-lectures.yml` (at the top of the repository) is the daily job. It is switched on; it commits the refreshed files to `main`.
* **Without the network.** `python3 tools/lectures/build_index.py` rebuilds from the data already in `data/`.

Safety: if YouTube returns a much shorter listing than last time (a rate limit, bad network), the old data is kept and the update
stops. The index is written to a temporary file and renamed, so a visitor never gets a half-written file. Videos saved while they
were still scheduled or live are fetched again until they have aired. A title spelled differently from day to day is folded into
one series (`out/merged_spellings.txt` lists every fold).

## How the metadata is worked out

| Field | Source |
| --- | --- |
| Speaker | Playlist titles of the form "Series - Speaker" (about 90% of videos), then the video description ("Lecture Series by …", "… on 12 May"), then the title itself. Different spellings of one person are merged automatically. |
| Series and episodes | Titles are stripped of "Part 3", "Day 2", "5/12" and similar, and videos with the same stem and speaker are grouped. |
| Topic and sub-topic | Rules in `taxonomy.py`, matched against the title, then the playlist title, then speaker-based fallbacks. First rule that matches wins. |
| Kavi / author / person | The `about` list on each rule (for example Kalidasa, Kuvempu, D. V. Gundappa). |
| Kavya / text | The `work` field on each rule (for example Raghuvamsha, Kumaravyasa Bharata). |
| Lecture date | Parsed from the description or title when present; otherwise the upload date. |

The YouTube "language" field is not used: it is wrong for many of these videos.

## Fixing a wrong or missing tag

Classification and speaker names are rule-based, so a few videos will be filed wrongly. Fix them
by editing a rule, never the JSON.

* **See what happened to a title:** `python3 tools/lectures/explain.py "Title as shown on YouTube"` prints the rule that matched.
* **Add or change a topic, author or text:** edit `tools/lectures/taxonomy.py`. Rules are `R(pattern, category, sub-topic, work, about, tags)`.
  The pattern is matched against the title with spaces, dots and case removed (so write `raghuvamsha`, not `Raghuvamsha`).
  Rules near the top of `EXTRA_FIRST` win over everything below.
* **Merge two spellings of one speaker, or drop a name that is not a person:** edit `NAME_ALIASES_RAW` or
  `NOT_PEOPLE_RAW` at the top of `tools/lectures/speakers.py`.
* Rebuild with `python3 tools/lectures/build_index.py`, then check:
  * `tools/lectures/out/unclassified.txt`: series that matched no rule (they appear under "Other Talks").
  * `tools/lectures/out/speakers.txt`: every speaker with the spellings merged into it.
  * `tools/lectures/out/summary.txt`: videos per topic and sub-topic.

## What is in tools/lectures/

| File | Purpose |
| --- | --- |
| `update.sh` | the one command: sets up yt-dlp, runs `fetch_channel.sh`, prints what was added |
| `fetch_channel.sh` | reads the channel with yt-dlp and rebuilds the index |
| `build_index.py` | parses titles, speakers and dates, groups series, writes `data/lectures/lectures-data.json` |
| `whats_new.py` | lists the videos added or removed by the last update |
| `taxonomy.py`, `speakers.py` | the topic, author, text, tag and speaker rules |
| `explain.py` | shows which rule matched a given title |
| `../../.github/workflows/refresh-lectures.yml` | the daily job on GitHub (runs `fetch_channel.sh` and commits the result) |
| `data/` | what was read from YouTube; the index is built from it |
| `out/` | reports from the last update: `new_videos.txt`, `update_log.txt`, `merged_spellings.txt`, `unclassified.txt`, `speakers.txt`, `summary.txt`, `daily.log` |
