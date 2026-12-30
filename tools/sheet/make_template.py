"""Writes GIPA-programmes-sheet.csv from data/events.json: the programmes in the layout of the Google Sheet
that the website can read (see HOW-TO-UPDATE-PROGRAMMES.md). Run it from anywhere:

    python3 tools/sheet/make_template.py

The file is UTF-8 with a byte-order mark, so Kannada opens correctly in Google Sheets and in Excel."""
import csv, json, os

here = os.path.dirname(os.path.abspath(__file__))
site = os.path.dirname(os.path.dirname(here))
events = json.load(open(os.path.join(site, "data", "events.json"), encoding="utf-8"))["events"]
default_venue = json.load(open(os.path.join(site, "data", "events.json"), encoding="utf-8"))["meta"].get("default_venue", "")

SPEAKERS = 4
head = ["Date", "Start", "End", "Title", "Type", "Series", "Part", "Day", "Days"]
for i in range(1, SPEAKERS + 1):
    head += ["Speaker %d" % i, "Speaker %d role" % i, "Speaker %d details" % i]
head += ["Sponsor / endowment", "Venue", "Notes"]

out = os.path.join(here, "GIPA-programmes-sheet.csv")
with open(out, "w", encoding="utf-8-sig", newline="") as f:
    w = csv.writer(f)
    w.writerow(head)
    for e in sorted(events, key=lambda e: (e["date"], e.get("start") or "")):
        row = [e["date"], e.get("start") or "", e.get("end") or "", e.get("title") or "", e.get("category") or "",
               e.get("series") or "", e.get("series_part") or "", e.get("day") or 1, e.get("days") or 1]
        sp = e.get("speakers") or []
        for i in range(SPEAKERS):
            s = sp[i] if i < len(sp) else {}
            row += [s.get("name", ""), s.get("role", ""), s.get("info", "")]
        row += [e.get("organiser") or "", e.get("venue") if e.get("venue") != default_venue else "", e.get("notes") or ""]
        w.writerow(row)
print("wrote", out, "-", len(events), "programmes")
