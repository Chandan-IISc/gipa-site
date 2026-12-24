#!/usr/bin/env python3
"""Turn the old GIPA "Programmes" page (prog.php) into data/events.json.

Usage:  python3 -I tools/import_prog_html.py <prog.html> <out events.json>

This is how the Jan-Jun 2019 programmes were loaded. The same JSON layout is
used for any new events (see README.md), so a PDF of talks can be converted to
the same shape.
"""
import html
import json
import re
import sys
from datetime import date

DEFAULT_VENUE = "D.V.G. Sabhangana (ಡಿ.ವಿ.ಜಿ. ಸಭಾಂಗಣ)"


def clean(s):
    s = re.sub(r"<[^>]+>", "", s)
    s = html.unescape(s).replace("​", "")
    return re.sub(r"\s+", " ", s).strip()


def parse_time(label):
    """'ಸಂಜೆ 6.30 - 7.45' -> ('18:30', '19:45'); '6.30 pm' -> ('18:30', None)."""
    nums = re.findall(r"(\d{1,2})[.:](\d{2})", label)
    out = []
    for h, m in nums[:2]:
        h = int(h)
        if h < 12:  # every programme on the old page is an evening one
            h += 12
        out.append(f"{h:02d}:{m}")
    start = out[0] if out else None
    end = out[1] if len(out) > 1 else None
    return start, end


ROLE_ONLY = re.compile(r"^\(([^()]*)\)$")  # a line that is just "(role)"
SERIES = re.compile(r"\s*\(?\s*ಸರಣಿ\s*[-–]\s*(\d+)\s*\)?\s*$")


def split_designation(text):
    m = re.match(r"^(.*?)\s*\((.*)\)\s*$", text)
    if m and m.group(1):
        return m.group(1).strip(), m.group(2).strip()
    return text, ""


def parse_event_cell(cell):
    lines = []
    for seg in re.split(r"<br\s*/?>", cell):
        span = re.search(r'<span class="special">(.*?)</span>', seg, re.S)
        special = clean(span.group(1)) if span else None
        rest = clean(re.sub(r'<span class="special">.*?</span>', "", seg, flags=re.S))
        if special or rest:
            lines.append((special, rest))

    speakers, kind = [], ""
    plain = []  # lines with no role: the last one is the title, earlier ones are names
    i = 0
    while i < len(lines):
        special, rest = lines[i]
        nxt = lines[i + 1] if i + 1 < len(lines) else None
        inline_role = ROLE_ONLY.match(rest).group(1) if rest and ROLE_ONLY.match(rest) else None
        next_role = None
        if nxt and nxt[0] is None and ROLE_ONLY.match(nxt[1]):
            next_role = ROLE_ONLY.match(nxt[1]).group(1)

        if special and inline_role:  # "Name (role)"
            name, desig = split_designation(special)
            speakers.append({"name": name, "role": inline_role, "info": desig})
        elif special and next_role:  # "Name" / "(role)" / "Title"
            name, desig = split_designation(special)
            speakers.append({"name": name, "role": next_role, "info": desig})
            kind = kind or next_role
            i += 1  # skip the role line
        elif special:
            plain.append(special)
        elif rest:
            plain.append(rest)
        i += 1

    title = plain.pop() if plain else ""
    for name_line in plain:  # name given without any role
        name, desig = split_designation(name_line)
        speakers.append({"name": name, "role": "", "info": desig})
    return speakers, title, kind


def categorise(title, speakers, kind):
    roles = {s["role"] for s in speakers}
    if "ವಾಚನ" in roles or "ವ್ಯಾಖ್ಯಾನ" in roles or "ತೊರವೆ" in title:
        return "Gamaka"
    if roles & {"ಗಾಯನ", "ಪಿಟೀಲು", "ಮೃದಂಗ", "ಖಂಜಿರ"}:
        return "Music"
    if "ವಧಾನ" in title:  # ಅವಧಾನ / ಅಷ್ಟಾವಧಾನ / ಶತಾವಧಾನ
        return "Avadhana"
    if "ಪ್ರವಚನ" in kind:
        return "Discourse"
    return "Lecture"


def main(src, dst):
    page = open(src, encoding="utf-8", errors="ignore").read()
    venue_m = re.search(r"Venue\s*:\s*([^<]+)", page)
    rows = re.findall(r'<tr id="d(\d{4}-\d{2}-\d{2})">(.*?)</tr>', page, flags=re.S)

    events = []
    seen = {}
    for iso, body in rows:
        date_cell = re.search(r'<td class="date">(.*?)</td>', body, re.S).group(1)
        parts = [clean(p) for p in re.split(r"<br\s*/?>", date_cell)]
        time_label = parts[2] if len(parts) > 2 else ""
        start, end = parse_time(time_label)
        sponsor = clean(re.search(r'<td class="sponsor">(.*?)</td>', body, re.S).group(1))
        speakers, title, kind = parse_event_cell(
            re.search(r'<td class="event">(.*?)</td>', body, re.S).group(1)
        )
        series, part = "", None
        sm = SERIES.search(title)
        if sm:
            part = int(sm.group(1))
            series = SERIES.sub("", title).strip(" '\"`‘’")
        seen[iso] = seen.get(iso, 0) + 1
        events.append(
            {
                "id": f"{iso}-{seen[iso]}",
                "date": iso,
                "start": start,
                "end": end,
                "time_label": time_label,
                "title": title,
                "category": categorise(title, speakers, kind),
                "series": series,
                "series_part": part,
                "speakers": speakers,
                "organiser": sponsor,
                "venue": "",
                "notes": "",
            }
        )

    events.sort(key=lambda e: (e["date"], e["start"] or ""))
    data = {
        "meta": {
            "default_venue": DEFAULT_VENUE,
            "page_venue_note": clean(venue_m.group(1)) if venue_m else "",
            "source": "Programmes January-June 2019 (old gipa-bng.org programmes page)",
        },
        "events": events,
    }
    with open(dst, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    print(f"{len(events)} events, {events[0]['date']} .. {events[-1]['date']} -> {dst}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
