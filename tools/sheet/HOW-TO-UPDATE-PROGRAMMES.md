# How the Institute's staff change the programmes

The programmes on the website (Home, Programmes, Calendar) are kept in a **Google Sheet**. Whoever may change them signs in
to Google and edits the sheet. The website reads the sheet, so there is nothing to upload and no website file to touch.
Who can edit is decided by who the sheet is shared with, in Google's own Share button.

The talks on the YouTube channel need no editing: the Lecture library updates itself from the channel.

## Set it up once (about 15 minutes)

1. Sign in to Google with the account the Institute wants to own the sheet (for example the Institute's Gmail).
2. Go to <https://sheets.google.com> and choose **Blank spreadsheet**.
3. **File > Settings**, set **Locale** to **India**, and save. (This makes dates day-first, as in India.)
4. **File > Import > Upload**, choose `GIPA-programmes-sheet.csv` (it is next to this file), then:
   * Import location: **Replace spreadsheet**
   * **Untick** "Convert text to numbers, dates, and formulas"
   * Choose **Import data**. The 172 programmes for January to June 2027 appear, one row for each day of a programme.
5. Share the sheet: **Share**, then add the people who may change it as **Editor**. Leave "General access" as **Restricted**.
6. Publish it for the website to read: **File > Share > Publish to web**. Under *Link*, choose the sheet tab and
   **Comma-separated values (.csv)**, then **Publish**, and copy the address it shows (it ends in `output=csv`).
7. Give that address to whoever looks after the website; it goes into `data/config.json`, in the line
   `"programmes_sheet_csv"`. From then on the website follows the sheet.

   Anyone with that address can read the sheet (the programmes are public anyway), but only the people it was shared with can change it.

## Every six months: the new programmes

1. In the sheet, select all the old rows (keep row 1, the headings) and delete them, or make a new sheet tab from the old one.
2. Type or paste the new programmes, one row for each day of a programme.
3. Open `check-programmes.html` on the website (for example `https://…/check-programmes.html`). It shows how many programmes the
   website found, the date range, and any row it could not use, with the row number and the reason. Fix those rows in the sheet.
   Changes show on the website within a few minutes of editing (Google refreshes the published copy about every five minutes).

## The columns

| Column | What to write |
|---|---|
| Date | `2027-03-15`. A date written as `15/03/2027` also works (day first). Set the column to **Format > Number > Date** with the pattern `yyyy-mm-dd` if Google changes how it looks |
| Start, End | `18:00` and `19:30`. `6:00 pm` also works. End may be left empty (the calendar buttons then assume 90 minutes) |
| Title | The title as it should appear |
| Type | `Lecture`, `Discourse`, `Music`, `Dance`, `Harikathe`, `Gamaka` or `Avadhana`. Another word is shown as it is |
| Series, Part | The series name, and the number of this talk in it (leave empty if not a series) |
| Day, Days | For a programme over several days, write one row for each day: *Day* is this day's number and *Days* the total (1 and 3, then 2 and 3, then 3 and 3). Leave empty for a one-day programme |
| Speaker 1 … Speaker 4 | Name; *role* (what they do in the programme, such as ಉಪನ್ಯಾಸ); *details* (who they are, in brackets on the site) |
| Sponsor / endowment | The endowment or sponsor, if any |
| Venue | Leave empty for the D.V.G. Sabhangana; write another venue if it differs |
| Notes | Anything else to print on the programme |

Rows that are completely empty are ignored. A row with no title, or a date or time that cannot be understood, is left out and listed on the check page.
If the sheet cannot be read at all (for example no internet, or it was un-published), the website quietly shows the programmes
that came with it (`data/events.json`) instead of showing nothing.

## For whoever looks after the website

* `data/config.json` holds the published sheet address (`programmes_sheet_csv`) and the default venue. An empty address means: use `data/events.json`.
* `python3 tools/sheet/make_template.py` rewrites `GIPA-programmes-sheet.csv` from `data/events.json`.
* The code that reads the sheet is in `js/gipa.js` (`parseCSV`, `eventsFromSheet`, `loadEvents`); `js/check-programmes.js` is the check page.
