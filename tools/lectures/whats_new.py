#!/usr/bin/env python3
"""
List what changed between two builds of the lecture index.

    python3 tools/whats_new.py OLD.json NEW.json

Writes tools/lectures/out/new_videos.txt (every video that was added or removed, grouped by series),
prints a one-line summary, and, when run inside GitHub Actions, sets the outputs `new` and
`removed` so the workflow can decide whether to commit.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))


def load(path):
    """-> (id -> record) for every video in an index file; {} if the file is missing or unreadable."""
    try:
        data = json.load(open(path, encoding="utf-8"))
    except (OSError, ValueError):
        return {}, None
    cats = [c["name"] for c in data.get("cats", [])]
    speakers = data.get("speakers", [])
    vids = {}
    for s in data.get("series", []):
        who = ", ".join(speakers[i] for i in s.get("s", []) if i < len(speakers))
        cat = cats[s["c"]] if 0 <= s.get("c", -1) < len(cats) else ""
        for d in s.get("d", []):
            vids[d[0]] = dict(id=d[0], title=d[1], mins=d[2], lecture=d[3], upload=d[4],
                              series=s.get("t", ""), speaker=who, cat=cat, sub=s.get("u", ""))
    return vids, data


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    old, _ = load(sys.argv[1])
    new, data = load(sys.argv[2])
    if data is None:
        sys.exit("cannot read the new index: " + sys.argv[2])
    added = [new[i] for i in new if i not in old]
    removed = [old[i] for i in old if i not in new]
    added.sort(key=lambda v: (v["upload"] or "", v["lecture"] or ""), reverse=True)

    os.makedirs(os.path.join(HERE, "out"), exist_ok=True)
    path = os.path.join(HERE, "out", "new_videos.txt")
    with open(path, "w", encoding="utf-8") as f:
        f.write("# Changes in the last refresh (%s): %d videos added, %d removed; %d in the library now\n"
                % (data.get("generated", "?"), len(added), len(removed), len(new)))
        if added:
            f.write("\n## Added\n")
            by_series = {}
            for v in added:
                by_series.setdefault((v["series"], v["speaker"], v["cat"], v["sub"]), []).append(v)
            for (series, who, cat, sub), vs in by_series.items():
                f.write("\n%s   [%s]   %s > %s\n" % (series, who or "speaker not found", cat, sub))
                for v in vs:
                    f.write("   %s  uploaded %s  %3d min  %s\n"
                            % (v["id"], v["upload"] or "?", v["mins"] or 0, v["title"]))
        if removed:
            f.write("\n## Removed (deleted, made private, or not yet public)\n")
            for v in removed:
                f.write("   %s  %s\n" % (v["id"], v["title"]))

    # one line per refresh, so the history of the automatic runs can be read at a glance
    with open(os.path.join(HERE, "out", "update_log.txt"), "a", encoding="utf-8") as f:
        f.write("%s  +%d added  -%d removed  %d videos in total\n"
                % (data.get("generated", "?"), len(added), len(removed), len(new)))

    print("Videos added: %d   removed: %d   in the library now: %d   (details: tools/lectures/out/new_videos.txt)"
          % (len(added), len(removed), len(new)))
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a", encoding="utf-8") as f:
            f.write("new=%d\nremoved=%d\ntotal=%d\n" % (len(added), len(removed), len(new)))


if __name__ == "__main__":
    main()
