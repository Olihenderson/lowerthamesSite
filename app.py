import csv
import io
import sqlite3

from flask import Flask, g, jsonify, render_template, render_template, request

# makes the flask app, __name__ tells flask where to look for the templates and static folders
app = Flask(__name__)

# where the database file lives
db_location = "var/fish.db"


# opens a db connection and keeps it on g so every bit of one request shares the same connection
def get_db():
    db = getattr(g, "db", None)
    if db is None:
        db = sqlite3.connect(db_location)
        g.db = db
    return db


# flask runs this automatically when a request finishes, closes the connection so it doesnt stay open
@app.teardown_appcontext
def close_db_connection(exception):
    db = getattr(g, "db", None)
    if db is not None:
        db.close()


# builds a fresh empty table from schema.sql, only called from load_data.py so the app never wipes its own data
def init_db():
    with app.app_context():
        db = get_db()
        with app.open_resource("schema.sql", mode="r") as f:
            db.cursor().executescript(f.read())
        db.commit()


# home page, the landing page ppl see first
@app.route("/")
def index():
    # title goes in the browser tab and page tells base.html which nav link to highlight
    return render_template("index.html", title="Home", page="index")


# dashboard page, this is where the map and bar chart will go later
# trailing slash means /dashboard redirects to /dashboard/ so both work
@app.route("/dashboard/")
def dashboard():
    return render_template("dashboard.html", title="Dashboard", page="dashboard")


# about page, explains where the data comes from and why i picked the lower thames
@app.route("/about/")
def about():
    return render_template("about.html", title="About the Data", page="about")


# turns the ?year= url parameter into a number, returns (year, error)
# year is None when no year was given which means "all years"
def read_year():
    year = request.args.get("year", "")
    if year == "":
        return None, None
    # isdigit is false for stuff like "abc" or "20x4" so we can send a proper 400 back
    if not year.isdigit():
        return None, "year must be a whole number, e.g. ?year=2024"
    return int(year), None


# list of years in the data, the slider on the dashboard uses this for its min and max
@app.route("/api/years/")
def api_years():
    db = get_db()
    years = []
    for row in db.cursor().execute("SELECT DISTINCT year FROM survey_results ORDER BY year"):
        years.append(row[0])
    return jsonify(years), 200

# every site with its position and total fish caught, optionally for one year (for the map)
@app.route("/api/sites/")
def api_sites():
    year, error = read_year()
    if error:
        # 400 bad request bc the client sent something we cant use
        return jsonify({"error": error}), 400

    db = get_db()
    # two versions of the query bc the year filter is optional
    if year is None:
        sql = "SELECT site_id, site_name, easting, northing, SUM(fish_count) FROM survey_results GROUP BY site_id ORDER BY site_name"
        rows = db.cursor().execute(sql).fetchall()
    else:
        sql = "SELECT site_id, site_name, easting, northing, SUM(fish_count) FROM survey_results WHERE year=? GROUP BY site_id ORDER BY site_name"
        rows = db.cursor().execute(sql, [year]).fetchall()

    # rows come back as tuples, turn each one into a dict so the json has proper key names for d3
    sites = []
    for row in rows:
        sites.append({
            "site_id": row[0],
            "site_name": row[1],
            "easting": row[2],
            "northing": row[3],
            "total": row[4],
        })
    return jsonify(sites), 200

# total of each species across the whole lower thames, optionally for one year (for the bar chart)
@app.route("/api/species/")
def api_species():
    year, error = read_year()
    if error:
        return jsonify({"error": error}), 400

    db = get_db()
    if year is None:
        sql = "SELECT species, SUM(fish_count) AS total FROM survey_results GROUP BY species ORDER BY total DESC"
        rows = db.cursor().execute(sql).fetchall()
    else:
        sql = "SELECT species, SUM(fish_count) AS total FROM survey_results WHERE year=? GROUP BY species ORDER BY total DESC"
        rows = db.cursor().execute(sql, [year]).fetchall()

    species = []
    for row in rows:
        species.append({"species": row[0], "total": row[1]})
    return jsonify(species), 200

# one site's species breakdown, optionally for one year (for when you click a site on the map)
# int: in the url means flask only matches numbers and hands us an int 
@app.route("/api/sites/<int:site_id>/")
def api_site_detail(site_id):
    year, error = read_year()
    if error:
        return jsonify({"error": error}), 400

    db = get_db()

    # look the site up first so we can send a 404 if it doesnt exist
    site = db.cursor().execute(
        "SELECT site_id, site_name, easting, northing FROM survey_results WHERE site_id=? LIMIT 1",
        [site_id],
    ).fetchone()
    if site is None:
        return jsonify({"error": "no site with id " + str(site_id)}), 404

    if year is None:
        sql = "SELECT species, SUM(fish_count) AS total FROM survey_results WHERE site_id=? GROUP BY species ORDER BY total DESC"
        rows = db.cursor().execute(sql, [site_id]).fetchall()
    else:
        sql = "SELECT species, SUM(fish_count) AS total FROM survey_results WHERE site_id=? AND year=? GROUP BY species ORDER BY total DESC"
        rows = db.cursor().execute(sql, [site_id, year]).fetchall()

    species = []
    for row in rows:
        species.append({"species": row[0], "total": row[1]})

    # the years this site was actually surveyed, handy for showing "not surveyed in 2022" on the dashboard
    years = []
    for row in db.cursor().execute("SELECT DISTINCT year FROM survey_results WHERE site_id=? ORDER BY year", [site_id]):
        years.append(row[0])

    data = {
        "site_id": site[0],
        "site_name": site[1],
        "easting": site[2],
        "northing": site[3],
        "years_surveyed": years,
        "species": species,
    }
    return jsonify(data), 200



# downloads the rows behind whatever the dashboard is showing as a csv file
# takes the same ?year= as the other endpoints plus an optional ?site= for one site
@app.route("/api/export/")
def api_export():
    year, error = read_year()
    if error:
        return jsonify({"error": error}), 400

    site = request.args.get("site", "")
    if site != "" and not site.isdigit():
        return jsonify({"error": "site must be a site id number, e.g. ?site=8073"}), 400

    # build the where part of the query bit by bit depending which filters were sent
    # the values still go in through ? placeholders so nothing from the url gets glued into the sql
    conditions = []
    values = []
    if year is not None:
        conditions.append("year=?")
        values.append(year)
    if site != "":
        conditions.append("site_id=?")
        values.append(int(site))

    sql = "SELECT site_id, site_name, easting, northing, survey_date, year, method, species, latin_name, fish_count FROM survey_results"
    if len(conditions) > 0:
        sql = sql + " WHERE " + " AND ".join(conditions)
    sql = sql + " ORDER BY survey_date, site_name, species"

    db = get_db()
    rows = db.cursor().execute(sql, values).fetchall()

    # write the csv into a string in memory instead of a file on disk, stringio acts like a file
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["site_id", "site_name", "easting", "northing", "survey_date", "year", "method", "species", "latin_name", "fish_count"])
    writer.writerows(rows)

    # filename says what filters were used so downloads dont all end up with the same name
    filename = "lower_thames_fish"
    if year is None:
        filename = filename + "_all_years"
    else:
        filename = filename + "_" + str(year)
    if site != "":
        filename = filename + "_site_" + site
    filename = filename + ".csv"

    # content type tells the browser its a csv, content disposition attachment makes it download instead of showing as text
    headers = {
        "Content-Type": "text/csv",
        "Content-Disposition": "attachment; filename=" + filename,
    }
    return output.getvalue(), 200, headers