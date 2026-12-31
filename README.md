# GIPA website (local build)

Plain HTML, CSS and JavaScript. No build step, no database.

## Run it

```bash
cd gipa-site
python3 serve.py          # then open http://localhost:8000
```

Use the server rather than double-clicking the HTML files: Home, Programmes and Calendar read
`data/events.json` and `data/kaggas.json`, and browsers block that for `file://` pages.

## Pages

Page text is taken word for word from `GIPA Website.docx` (the latest copy is in `_source/v2/`, with its PDF export; the first copy is in `_source/`). Nothing on the content pages is re-worded (three typos in the document were corrected on the site at your request: "or simply. DVG", "propert," and the italic in "Vedas"): the only text not from the document is menu, button, filter and tab labels. If the document changes, change the same sentence in the page.

| Menu item | File | Notes |
|---|---|---|
| Home | `index.html` | Introduction, **Programme of the day** (today's programmes, or the next day that has any), **Kagga of the day**, links into the site |
| About > Background | `background.html` | History as a timeline, founding members, objectives, premises, and the six Sanskrit benedictory verses of 1956 with their English (`.verse` blocks at the end). Contents list on the left |
| About > The Founder | `founder.html` | D. V. Gundappa: portrait, two photographs, positions held, books, and at the end ten pictorial slides (family, handwriting, the last day and so on) |
| About > Council of Management | `council.html` | Present members and short profiles. Each member has a round photograph (`images/council/<id>.webp`, 360 px, cropped to the face from the originals kept in `_source/board-photos/`, with no location data) in the list and beside the profile. Each member's name in the list is a link to the profile below it (`#v-nagaraj`, `#b-s-ramu` and so on; a new member needs an `id` on the profile and a link in the list) |
| Activities | `activities.html` | Five tabs: Programmes, Study Circle, Library, Reading Room, The DVG Smaraka Puraskara. Address ends `#programmes`, `#study-circle`, `#library`, `#reading-room`, `#puraskara` |
| **Programmes** | `programmes.html` | Every programme of the half-year with search and filters (year, month, type, speaker, sponsor or endowment, talk series). Filters are kept in the address bar so a filtered list can be shared |
| **Calendar** | `events.html` | Monthly calendar and a panel with the programmes of the selected day. Opens on the next month that has programmes if the current month has none. Every programme that has not yet happened has "Add to calendar" links (here, on Programmes and on the Home page): *Google* opens Google Calendar's new-event page filled in, *Apple / Outlook* downloads an `.ics` file (Indian Standard Time). Both are made in the browser by `js/gipa.js`; a programme with no end time is given 90 minutes |
| Resources | `resources.html` | Three tabs: YouTube Channel, E-books, Gallery (`#youtube`, `#ebooks`, `#gallery`). The old `#archives` address now goes to the Archives page. The YouTube Channel tab holds the **Lecture library** (below), where the document says "[Include the lecture library here]". The Gallery has these groups: D. V. Gundappa, Family, Letters and Documents, DVG as a Journalist (five dated sets of journal pages), The Institute, Major Events, Speakers |
| Resources > Archives | `archive.html` | One page called Archives: the paragraph about the GIPA Archives, a row of four collection cards, then *Public Affairs*, 1949 to 1982, every issue: Volumes (year > issue > articles), Articles A to Z, Authors, Notes and Search. The other three cards open *The Indian Review of Reviews* (1921 to 1927), *The Karnataka* (1914 to 1916) and *All About Mysore*. See "Archives" below |
| Contact Us | `contact.html` | Address (Bengaluru 560 004), phone, e-mail, the Google Maps coordinates (12.9396175, 77.5667682, read from Google's own listing for the Institute) and a "Find us on the map" button that opens that listing |
| Support Us | `support.html` | Bank details, the UPI "Scan & Pay" QR code (`images/gipa-upi-qr.webp`, made from the bank's PDF in `_source/payment/`; checked to scan) and the 80G note |

Menu, top bar, breadcrumbs, the "On this page" contents list and the footer (with the line "Developed and maintained by Chandan Jayaram" beside the copyright) are written by `js/site.js` (the `NAV`
list at the top defines the menu). Breadcrumbs: a page that is the whole of its menu group (Resources, Activities) shows
just "Home / Resources"; a page below a group shows "Home / Resources / Archives", and the group's name is a link
when the group has a page of its own (About opens its first page, Background, and on the Background page itself it is plain text). A page only needs `<body data-page="..." class="has-wm">`, a `page-hero` band and its
content. The contents list is built from the `h2` headings inside `.reading-layout .prose`, and is left out when a
page has fewer than three.

## Look and feel

* **Theme: maroon and ivory.** Ivory paper (`--ivory`), deep maroon for headings, buttons, links, top bar and footer
  (`--maroon`, `--maroon-deep`), a muted gold (`--gold`) used only for thin rules. All colours are variables at the top of
  `css/style.css`. Each programme type has its own colour (`.cat-Lecture`, `.cat-Discourse` ... with `--cat` and
  `--cat-soft`), used on the calendar dots and the badges.
* **Watermark.** `images/new/gipa-sketch.webp` (the pencil sketch of the Institute, tinted maroon, transparent) sits
  behind the text of every page that has `class="has-wm"` on `<body>`: a fixed, faint layer (`body.has-wm::before`,
  `opacity` about 0.085). Raise or lower that opacity if it is too strong or too weak on a given screen. The home page
  header uses a stronger copy of the same sketch. `images/new/dvg-sketch.webp` is the stamp-style portrait used on
  Home and the Founder page.
* **Fonts** (self-hosted in `fonts/`, declared in `css/fonts.css`, so the site works offline): Laila for headings,
  Mukta for text, Noto Serif / Noto Sans Kannada picked automatically for Kannada. The base size is `html { font-size }`
  (everything else is in `rem`). Do not add letter-spacing or upper-case to anything that can contain Kannada.
* **Tabs** (`js/tabs.js`): any block marked `data-tabs`; the active tab is kept in the address (`#study-circle`) and
  the arrow keys move between tabs.
* **YouTube** is contacted only when a visitor chooses a lecture to watch (privacy-friendly `youtube-nocookie` embed). The Lecture library shows no YouTube thumbnails, so simply opening the page sends nothing to YouTube.
* Photographs of D. V. Gundappa carry the credit "© K. G. Somsekhar" as printed on the originals.

## Photographs

* The folder `Major Events and Speakers` (46 files, kept untouched in `_source/major-events/`) was resized to web size:
  `images/events/NAME.webp` (large, 1600 px wide, shown when a photograph is clicked) and `NAME-t.webp` (thumbnail).
  The ten numbered files (`1.jpg` to `10.jpg`) are Kannada slides with their own captions; they are in `images/founder/slide-NN.webp`.
* The caption of every photograph is its file name, as supplied. The sketch of the Institute and the portrait sketch are in `images/new/`.
* Where they appear: Home (four picture tiles), Background (the building, under The Premises), Activities (full hall and crowd
  in Programmes, DVG Smaraka Bhavana in Study Circle, DVG Memorabilia in Library), Founder (slides), Contact (the building)
  and the Gallery (all of them, with Back and Next arrows in the enlarged view).
* To add a photograph to the Gallery: make a large and a thumbnail copy, then copy one `<figure>` block in the matching group of
  `resources.html` and change the file names and caption. The page `js/gallery.js` needs no change.
* **More photographs (December 2026).** The Drive folder *More Photographs* (36 pictures and one PDF) is in `images/dvg/`, a large
  copy (`NAME.webp`, at most 2000 px) and a thumbnail (`NAME-t.webp`) of each. The originals stay out of the site (they were large scans).
  The five loose portraits, the album photograph and the scans of papers were cropped to their contents; the pages of *Karnataka*,
  *The Karnataka*, *The Dynamics of Society* and *Public Affairs* were taken from photographs of bound volumes, so the coloured
  strip down one side was trimmed and the paper grain lightly smoothed to keep the files small. Captions of the papers are the
  file names that came with them ("Mizra" corrected to "Mirza"); captions of the journal pages are read from the printed headings
  and dates. Groups that must be read in order (Family, Letters and Documents; DVG as a Journalist) use `class="gallery rows"`,
  which lays the pictures out row by row; the other groups flow down columns. The enlarged view has an "Open full size" link,
  because a newspaper page is too small to read inside the frame.

## Archives (`archive.html`)

The page used to be two things, a short Archives tab on Resources and a separate Journal archive page; they are now this one page, and
the menu has a single entry, Resources > Archives. `resources.html#archives` redirects here so old links still work.

The old site's journal pages (`volumes.php`, `articles.php`, `authors.php`, `notes.php`, `search.php`) were copied, not linked:
216 issues of *Public Affairs* (1949 to 1982), their lists of articles, notes and authors, and the scans themselves.
`js/archive.js` is the whole interface; the views are chosen by the address after `#` (`#volumes/1954/March-April`,
`#articles/B`, `#authors/id/1001`, `#search?w=swaraj*&m=any`), so every view can be bookmarked or shared.

* **Scans.** The original files were DjVu (a format browsers cannot open). Each issue was converted to a PDF
  (`archive/<year>/<Month>.pdf`) that opens in any browser and in which the printed pages are crisp black on white; the cover
  and the pages with photographs keep their picture (grey). A cover picture sits beside each PDF (`<Month>.webp`).
  The original DjVu files are kept, unpublished, in `_source/archive-djvu/`.
* **Text.** Every PDF carries an invisible text layer (so the browser's own find works inside it). It comes from the OCR text in
  the DjVu files; pages with none (all of 1967 and 1969, part of 1970) were read again with the macOS text recogniser.
  The OCR is machine-made, so some words are misread.
* **Data** is in `data/archive/`: `archive.json` (issues, authors, articles with start page and a note flag), `idx/` (a word index,
  split by the first two letters so a search fetches only what it needs), `text/` (page text, used for the snippets in results).
  These were built from the old site's lists (`volumes.php`, the 20 year pages, the issue pages, `articles.php`, `authors.php`,
  `notes.php`, A to Z) and the scans by the scripts in `tools/archive-build/` (see the README.txt there).
* **Search.** Title and Author match anywhere in the title or name; Words searches the text of every page (all or any of the
  words; end a word with `*` for longer forms); From and To limit the years. Very common words are ignored.
* **Notes** are the 1,946 articles the old site listed under Notes; every one of them is also an article.
* **1952 and 1966** appear in the old site's list of years but have no issues behind them there, so they are not shown.
* **Size.** The PDFs are about 350 MB in all. If the site is ever put on a host with a small quota, the PDFs are the part to move.

### The other collections (added 2026-12-31)

Four cards at the top of the Archives page switch between *Public Affairs* (everything above, unchanged) and three more collections of
D. V. Gundappa's publications. They are laid out exactly like Public Affairs: a title, a short introduction, a counts line, tabs, then
volume tiles, a grid of issue covers, an issue page with its contents, A to Z lists, authors and a search form (same CSS classes). **No file
sizes are shown for these collections**, only numbers of pages. The address after `#` chooses the view; `js/collections.js` does this and
`js/archive.js` only skips addresses that start with `#c/`.

| Collection | Tabs | Addresses |
|---|---|---|
| The Indian Review of Reviews, 1921 to 1927 (28 issues, 389 articles) | Volumes, Articles, Authors, Notes, Search | `#c/review-of-reviews`, `.../volumes/1925`, `.../volumes/1925/1925-07`, `.../articles/D`, `.../authors/id/<name>`, `.../notes`, `.../search?t=..&a=..&f=..&u=..` |
| The Karnataka, 1914 to 1916 (47 English issues, 13 Kannada) | Editions, Search | `#c/karnataka`, `.../volumes/english`, `.../volumes/english/1915-12-04`, `.../search?q=december+1915&e=english` |
| All About Mysore (20 chapters) | Chapters, Search | `#c/all-about-mysore`, `.../search?t=education` |

* **What a PDF is.** Journal: one article, or one run of short items (Notes and Comments, Progress of the World ...), shown with a "Short items"
  badge; "items inside" lists each short piece and opens the PDF at its page. Newspaper: one complete issue (the Kannada issues are page images,
  no searchable text). Book: the front matter, each chapter (plates kept inside it) and the advertisements.
* **Files.** `archive/collections/<collection>/...`, 487 PDFs, about 204 MB, with plain lowercase file names, plus 89 cover pictures in
  `archive/collections/<collection>/covers/*.webp` (360 x 540, the first page of the issue; for the journal, the first page that carries the
  masthead). Every PDF carries an invisible text layer (browser Find works inside it); the OCR is machine-made and not proofread, and rougher
  on the newspaper than on the books.
* **Data.** `data/archive/collections.json` (about 93 KB), loaded only when one of these collections is opened: collections > volumes
  (`id`, `label`, `title`, `sub`, `vol`, `vs`, `tag`, `front`, `back`, `issues`) > issues (`id`, `label`, `short`, `no`, `month`, `y`, `m`, `cover`, `ci`
  the item the cover came from, `items`) > items (`t` title, `a` author as shown, `as` sort name, `s` section, `p` printed pages, `p1` first
  printed page, `n` pages, `f` file, `g` run of short items, `m` front or back matter, `note`, `i` items inside as
  `[title, printed page, page in the PDF]`). There are no sizes in it. The journal has no whole-issue PDF, so its issue page has no
  "Read the issue" button.
* **Search.** By title, author and year (journal), by date or number and edition (newspaper), by chapter or heading (book). There is no
  full-text search across these collections yet; *Public Affairs* still has its own. Each form says so.
* **Authors.** Only 20 of the journal's 389 articles have an author in the data (13 names), so the Authors tab is short. The names are
  merged in `AUTHORS` in `publish_site.py`.
* **How it was made.** The slicing, OCR and `publish_site.py` live in `Documents/Review of Reviews/_pipeline/` (see the README there).
  `python3 -I publish_site.py <this folder>` copies the PDFs in, makes the covers and rewrites `collections.json`. The scripts are not in this repository.
* **Size.** The site is now about 600 MB (the limit for a GitHub Pages site is 1 GB), so there is room for about one more collection this size.
* **Public Affairs** still shows a file size under the cover on its issue pages; it was left as it was.

## Lecture library (Resources > YouTube Channel)

The library of the GIPA Live Events channel sits on the YouTube Channel tab of `resources.html`, under the text from the document.
It lists every lecture on the channel, and a lecture is watched on the page itself.

* **What the visitor sees.** A "Latest lectures" box (the six newest videos), the totals, a search box, and filters: topic area,
  speaker, kavi or author, text (kavya), theme, format and year. Results can be shown as series or as individual lectures,
  and sorted (newest upload first by default). Search understands Kannada and Roman spelling ("ಕುವೆಂಪು" finds "Kuvempu").
  A filtered view has its own address (`resources.html?q=Kuvempu#youtube`) that can be shared.
* **Watching.** Choosing a title or the round play button opens the lecture in a player over the page. A series shows its list of
  lectures in the player, and a click on one switches to it. Esc or Close shuts the player. "Watch on YouTube" opens the
  video there; a few videos (such as the 2019 inauguration) do not allow playing on other sites, and that link is the way to see them.
* **Files.** `js/lectures.js` (page), the "Lecture library" block at the end of `css/style.css`, and
  `data/lectures/lectures-data.json` (the index, 0.9 MB, loaded only when the YouTube Channel tab is showing).
* **Daily update, with nobody involved.** `python3 serve.py` keeps the index fresh by itself: once the file is more than 20 hours old,
  it runs `tools/lectures/update.sh` in the background, which reads the channel, sorts any new videos into the library and
  rewrites the index (a few minutes; the page keeps working meanwhile). If that fails, for example without internet, it tries
  again three hours later. The log is `tools/lectures/out/daily.log`; start the server with `--no-refresh` to switch this off.
  To update at once, run `bash tools/lectures/update.sh`. The first run makes its own copy of yt-dlp in `tools/lectures/.venv`.
* **On GitHub Pages (switched on 2026-12-30).** `.github/workflows/refresh-lectures.yml` runs every day at 07:10 India time. GitHub starts a small
  computer, runs `tools/lectures/fetch_channel.sh`, and commits the new index (`Lecture library: N new, …`) to `main` when videos were
  added or removed, and once a week (Mondays) for the view counts; GitHub Pages then publishes it. The first test run took about six minutes, read the whole channel
  and added one new video. To run it at once: the repository's Actions tab, "Refresh lecture library", Run workflow. Because the job commits to `main`,
  run `git pull` before pushing your own changes; if `python3 serve.py` also refreshed the lecture files on your computer,
  discard those with `git checkout -- data/lectures tools/lectures/data tools/lectures/out` first, since GitHub's copy is the same data.
  If the site later moves to another host, the refresh is the one command above, so schedule it there (cron on a server, for example).
* **How the sorting works, and fixing a wrong tag.** Speaker, series, topic and author tags are worked out from the video titles,
  playlists and descriptions by rules (`tools/lectures/taxonomy.py`, `speakers.py`; see `tools/lectures/README.md`). Titles that the channel spells differently from day to day are
  folded into one series (`out/merged_spellings.txt`). What the last update added is in `out/new_videos.txt`, and `out/update_log.txt`
  has one line per update. Reports `out/unclassified.txt` and `out/speakers.txt` show what the rules could not place.
* **Raw data.** `tools/lectures/data/` holds what was read from YouTube (about 4 MB); the index is rebuilt from it with
  `python3 tools/lectures/build_index.py` without touching the network.

## E-books (Resources > E-books)

The E-books tab lists the 57 titles of D. V. Gundappa on Google Play Books, each linking to its page there.
Hovering over a title (or tabbing to it) shows a card with the English title, the description that Google Play Books gives for
that book, the author and the month of publication. Pressing Esc closes the card. On a phone or tablet there is no hover, so each title has
a small "i" button that opens the same description under the title. A long description is cut at nine lines in the card;
the full text is on Google Play.

* **Files.** `js/ebooks.js` (the card), the "E-books" block at the end of `css/style.css`, and `data/ebooks.json` (loaded the first time a title is hovered).
* **Descriptions.** They are the publisher's own text from Google Play, copied as they are, in Kannada. Five books have no description there
  (*Munnudigalu 1* and *2*, *Marulamuniyana Kagga*, *Bidi Barahagalu*, and the biography of the coronation of George V); their card gives the title,
  author and date, and says that Google Play has no description and that a free sample can be read there. Nothing was written to fill the gap.
* **Adding or changing a book.** Add the `<li><a href="https://play.google.com/store/books/details?id=...">` line to the E-books list in `resources.html`,
  then run `python3 -I tools/ebooks/fetch_descriptions.py` (about a minute; it asks Google Play once per book, a second apart, sending only the book id).
  Books already fetched are kept; `--all` fetches every book again, which picks up descriptions Google Play adds later.

## Review copy on GitHub Pages

The site is published for review at https://chandan-iisc.github.io/gipa-site/ (public repository `Chandan-IISc/gipa-site`, branch `main`).
`.gitignore` keeps `_source/`, `_archive/`, zip files and `tools/archive-build/` out of it. The site uses only relative links, so it works under that sub-folder.
To publish a change, from this folder (the page is rebuilt a minute or two after the push):

```
git add -A && git commit -m "what changed" && git -c credential.helper= -c credential.helper='!gh auth git-credential' push
```

The Lecture library refreshes itself every day: on GitHub Pages by the job `.github/workflows/refresh-lectures.yml`, and on a computer by `python3 serve.py`.

## Changing the programmes without touching files (the "admin" route)

The staff keep the programmes in a Google Sheet, signed in with their Google account, and the website reads it
(`programmes_sheet_csv` in `data/config.json`; empty means "use `data/events.json`"). Step-by-step instructions for the
staff, with the column list, are in `tools/sheet/HOW-TO-UPDATE-PROGRAMMES.md`; `tools/sheet/GIPA-programmes-sheet.csv` is the current
172 programmes in the sheet's layout. `check-programmes.html` (not in the menu) shows what the website read from the sheet and which rows it could
not use. If the sheet cannot be read, the website falls back to `data/events.json`. Lectures need no editing, since the Lecture library follows the YouTube channel.

## Adding programmes

Everything on Programmes, Calendar and the Home panel comes from **`data/events.json`**. Add an object to the
`events` list and refresh the browser:

```json
{
  "id": "2027-07-05-1",
  "date": "2027-07-05",
  "start": "18:00",
  "end": "19:30",
  "time_label": "",
  "title": "Title of the talk",
  "category": "Discourse",
  "series": "",
  "series_part": null,
  "day": null,
  "days": null,
  "speakers": [
    { "name": "Speaker name", "role": "ಉಪನ್ಯಾಸ", "info": "designation or place" }
  ],
  "organiser": "Sponsor or endowment text",
  "venue": "",
  "notes": ""
}
```

* `date` is `YYYY-MM-DD`. `start` / `end` are 24-hour `HH:MM` (leave `end` empty if unknown). If `start` is empty,
  `time_label` is shown as written.
* `category`: `Lecture`, `Discourse`, `Music`, `Dance`, `Harikathe`, `Gamaka`, `Avadhana`, or any new word (it appears
  in the Type filter automatically; add a label and colour in `CATEGORIES` in `js/gipa.js` and `.cat-...` in the CSS).
* A programme that runs over several days is entered **once per day**, with `day` (1, 2 ...) and `days` (the total).
  The card then shows "Day 2 of 4".
* `series` + `series_part`: for numbered series. The Programmes page lists each series as a quick filter.
* `venue`: leave empty to use `meta.default_venue` (D.V.G. Sabhangana).
* Two programmes on the same day are fine; give them ids ending `-1`, `-2`.
* The `||` in names such as `ಡಾ||` is typed as two plain bars on purpose, to match the printed programme.

`data/events.json` holds the **172 programme entries of January to June 2027** (55 numbered items in the printed
booklet, with multi-day items spread over their days), typed in from `_source/GIPA-January to June 2027 Programmes.pdf`.
The booklet itself is offered for download from the Activities page (`files/GIPA-Programmes-Jan-Jun-2027.pdf`); when a
new half-year booklet arrives, replace that file and the data.

## Kagga of the day

`data/kaggas.json` has `book`, `author` and a list of `verses` (`{ "text": "line 1 |\nline 2 ||\n..." }`). The verse shown
depends on the date, so everyone sees the same one on a given day; "Another verse" shows the next. It holds only ten
verses at present (the ones found on the old site). Add more verses to the list and they join the rotation.

## Folders

* `css/`, `js/`, `fonts/`, `images/`, `files/`, `data/` as named.
* `_source/` the files supplied for this rebuild (Word document, programme booklet PDF, sketches, photographs).
* `_archive/` pages and data from the earlier versions that the new menu no longer uses (Sponsored Events, Foundations
  of Indian Culture, Monthly Journals, E-books, Gallery, and the 2019 sample programmes). Nothing links to them.
* `tools/import_prog_html.py` converted the old site's 2019 programme page; kept as a reference for the data format.
* `tools/archive-build/` scripts that built the Journal archive. `tools/lectures/` the scripts, raw data and reports behind the Lecture library. `tools/ebooks/` the script that reads the e-book descriptions from Google Play. `tools/sheet/` the programmes sheet: template and instructions.
