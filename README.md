# Lower Thames Freshwater Fish

An interactive data dashboard exploring Environment Agency freshwater fish surveys on the Lower Thames, from Cliveden down to Molesey (2020 to 2025).

Built with Python and Flask v 3.1.3 on the server, SQLite for storage, and D3.js for the interactive charts.

Oliver Henderson (40713911), SET09103 Advanced Web Technologies.

## Features

- **Map of survey sites** drawn over a hand drawn map of the Thames, with each circle sized by the number of fish caught
- **Year slider** that filters the map and the chart together
- **Species bar chart**, sorted and animated between years
- **Click a site** to see the species caught there
- **Download as CSV**: the data behind the current view, ready for further analysis

## Running the site

You need Python 3 and [uv](https://docs.astral.sh/uv/) installed.

```
uv venv env
env\Scripts\activate
uv pip install -r requirements.txt
uv run flask --app app run --debug
```

Then open http://127.0.0.1:5000 in a browser.

On macOS or Linux, activate with `source env/bin/activate` instead.

The database (`var/fish.db`) is already included. To rebuild it from the raw CSV files in `data/raw`, run:

```
uv run python load_data.py
```

## Project structure

```
app.py            Flask app: page routes, JSON API, database helpers
load_data.py      Filters the raw CSVs to the Lower Thames and loads them into SQLite
schema.sql        Database table definition
data/raw/         Original Environment Agency CSV exports
var/fish.db       SQLite database used by the app
templates/        Jinja2 templates (base.html is extended by every page)
static/css/       Stylesheet
static/js/        D3 library, bar chart, map and dashboard code
static/img/       Hand drawn Thames map used behind the site circles
```

## API

All endpoints return JSON, apart from the CSV export. `?year=` is optional on all of them; leave it out for all years.

| Endpoint | Returns |
| --- | --- |
| `/api/years/` | Years that have survey data |
| `/api/sites/?year=2024` | Every site with its position and total fish caught |
| `/api/species/?year=2024` | Total fish of each species, largest first |
| `/api/sites/8073/?year=2024` | Species caught at one site, plus the years it was surveyed |
| `/api/export/?year=2024&site=8073` | Matching survey rows as a CSV download |

Invalid parameters return `400`, and an unknown site returns `404`.

## Data

Freshwater fish survey data from the Environment Agency Ecology & Fish Data Explorer (https://environment.data.gov.uk/ecology/explorer/), exported for the West Thames area.

Contains Environment Agency information © Environment Agency and/or database right.

The data is filtered to the 42 West Thames sites. Two out-of-area sites in the export, and rows without a recorded count, are left out.

## Credits

- [D3.js](https://d3js.org/) v7 by Mike Bostock, included in `static/js`
- The Thames map drawing is my own