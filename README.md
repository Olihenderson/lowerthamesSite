# Lower Thames Freshwater Fish

An interactive data dashboard exploring Environment Agency freshwater fish surveys on the Lower Thames.

Built with Python and Flask v 3.1.3 on the server, SQLite for storage, and D3.js for the interactive charts.

Oliver Henderson (40713911), SET09103 Advanced Web Technologies.

## Features

- **Map of survey sites** drawn over a hand drawn map of the Thames, with each circle sized by the number of fish caught
- **Year slider** that filters the map and the chart together
- **Species bar chart**, sorted and animated between years
- **Click a site** to see the species caught there
- **Download as CSV**: the data behind the current view, ready for further analysis

## Running the site

You need Python 3 and uv installed

```
uv venv env
env\Scripts\activate
uv pip install -r requirements.txt
uv run flask --app app run --debug
```

Then open http://127.0.0.1:5000 in a browser.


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

https://github.com/Olihenderson/lowerthamesSite
