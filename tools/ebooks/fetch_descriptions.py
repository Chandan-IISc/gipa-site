#!/usr/bin/env python3
"""
Read the description of every e-book listed on resources.html from its Google Play Books page, and
save them to data/ebooks.json, which the E-books tab shows when a title is hovered.

    python3 -I tools/ebooks/fetch_descriptions.py                 # fetch books that are not in data/ebooks.json yet
    python3 -I tools/ebooks/fetch_descriptions.py --all           # fetch every book again
    python3 -I tools/ebooks/fetch_descriptions.py --cache DIR     # also keep each downloaded page in DIR

The book ids are taken from the links in resources.html, so after adding a book there, run this again.
One page is read per second, only the book id is sent, and a book whose page cannot be read keeps its
earlier description. A few books have no description on Google Play; they are saved with their English title,
author and date only, and are looked at again on every run.
"""
import argparse
import datetime
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from html.parser import HTMLParser

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
PAGE = os.path.join(ROOT, "resources.html")
OUT = os.path.join(ROOT, "data", "ebooks.json")
URL = "https://play.google.com/store/books/details?id=%s&hl=en_IN&gl=IN"
AGENT = "Mozilla/5.0 (compatible; gipa-site-builder/1.0)"


class BookPage(HTMLParser):
    """Pulls out the title, author, date, series line and description of a Google Play Books page."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.desc, self.title, self.author, self.date, self.series = [], [], [], [], []
        self._desc_depth = 0          # > 0 while inside the description <div>
        self._in = None               # which small field we are inside
        self._h1 = False
        self._series = False
        self._series_depth = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if self._desc_depth:
            if tag == "br":
                self.desc.append("\n")
            elif tag in ("p", "div"):
                self.desc.append("\n")
                if tag == "div":
                    self._desc_depth += 1
            return
        if tag == "div" and a.get("data-g-id") == "description" and not self.desc:
            self._desc_depth = 1
        elif tag == "h1":
            self._h1 = True
        elif tag == "span" and a.get("itemprop") == "name" and self._h1:
            self._in = "title"
        elif tag == "span" and a.get("itemprop") == "author":
            self._in = "author-box"
        elif tag == "span" and a.get("itemprop") == "datePublished":
            self._in = "date"

    def handle_endtag(self, tag):
        if self._desc_depth:
            if tag == "div":
                self._desc_depth -= 1
                if self._desc_depth == 0:
                    self.desc.append("\n")
            return
        if tag == "h1":
            self._h1 = False
        if tag == "span" and self._in:
            self._in = None

    def handle_data(self, data):
        if self._desc_depth:
            self.desc.append(data)
        elif self._in == "title":
            self.title.append(data)
        elif self._in == "date":
            self.date.append(data)
        elif self._in == "author-box" and data.strip() and not self.author:
            self.author.append(data)

    def result(self):
        text = "".join(self.desc).replace("\xa0", " ")
        paras = [re.sub(r"[ \t]+", " ", p).strip() for p in text.split("\n")]
        desc = "\n".join(p for p in paras if p)
        title = re.sub(r"\s+", " ", "".join(self.title)).strip()
        return dict(title=title, author="".join(self.author).strip(), published="".join(self.date).strip(), desc=desc)


def book_ids():
    s = open(PAGE, encoding="utf-8").read()
    ids = re.findall(r"play\.google\.com/store/books/details\?id=([A-Za-z0-9_\-]+)", s)
    return list(dict.fromkeys(ids))


def titles_in_page():
    """id -> the title as written in resources.html (Kannada)."""
    s = open(PAGE, encoding="utf-8").read()
    out = {}
    for m in re.finditer(r'<a href="https://play\.google\.com/store/books/details\?id=([^"&]+)"[^>]*>(.*?)</a>', s):
        out[m.group(1)] = html.unescape(re.sub(r"<[^>]+>", "", m.group(2))).strip()
    return out


def fetch(book_id, cache):
    last = None
    for attempt in range(3):
        try:
            req = urllib.request.Request(URL % book_id, headers={"User-Agent": AGENT, "Accept-Language": "en-IN,en;q=0.8"})
            with urllib.request.urlopen(req, timeout=40) as r:
                raw = r.read().decode("utf-8", "replace")
            if cache:
                with open(os.path.join(cache, book_id + ".html"), "w", encoding="utf-8") as f:
                    f.write(raw)
            return raw
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            last = e
            time.sleep(3 * (attempt + 1))
    raise RuntimeError(str(last))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--all", action="store_true", help="fetch every book again, not only the missing ones")
    ap.add_argument("--cache", help="directory in which to keep the downloaded pages")
    args = ap.parse_args()
    if args.cache:
        os.makedirs(args.cache, exist_ok=True)

    old = {}
    if os.path.exists(OUT):
        old = json.load(open(OUT, encoding="utf-8")).get("books", {})
    ids = book_ids()
    names = titles_in_page()
    books, failed, no_desc = {}, [], []
    for n, bid in enumerate(ids, 1):
        if bid in old and old[bid].get("desc") and not args.all:
            books[bid] = old[bid]
            continue
        try:
            info = BookPage()
            info.feed(fetch(bid, args.cache))
            r = info.result()
        except RuntimeError as e:
            print("  %2d/%d  %s  FAILED (%s)" % (n, len(ids), bid, e))
            failed.append(bid)
            if bid in old:
                books[bid] = old[bid]
            continue
        # Play titles read "Kannada title / English title"; keep the English part for the hover card
        en = r["title"].split(" / ", 1)[1].strip() if " / " in r["title"] else ""
        books[bid] = dict(title=names.get(bid, ""), en=en, author=r["author"], published=r["published"], desc=r["desc"])
        if r["desc"]:
            print("  %2d/%d  %s  %4d characters  %s" % (n, len(ids), bid, len(r["desc"]), names.get(bid, "")[:40]))
        else:       # some books have no description on Google Play; nothing is made up for them
            print("  %2d/%d  %s  no description on Google Play  %s" % (n, len(ids), bid, names.get(bid, "")[:40]))
            no_desc.append(bid)
        time.sleep(1.0)

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    tmp = OUT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump({"generated": datetime.date.today().isoformat(), "books": books}, f, ensure_ascii=False, indent=1)
    os.replace(tmp, OUT)
    print("saved %d descriptions to %s; %d books have no description on Google Play; %d pages could not be read"
          % (len([b for b in books.values() if b.get("desc")]), OUT, len(no_desc), len(failed)))
    if failed:
        print("could not read:", ", ".join(failed))
        sys.exit(1)


if __name__ == "__main__":
    main()
