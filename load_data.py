import csv

from app import app, get_db, init_db

# the raw environment agency files, downloaded from the ecology and fish data explorer
SITES_CSV = "data/raw/FW_Fish_Sites_2026-12-03.csv"
COUNTS_CSV = "data/raw/FW_Fish_Counts_2026-12-03.csv"

# the ea calls the lower thames stretch (maidenhead down to teddington) the west thames area
FOCUS_AREA = "West Thames"


# reads the sites file and keeps only sites in my focus area
# returns a dict keyed by site id so i can look a site up quickly for each count row
def load_sites():
    sites = {}
    # utf-8-sig handles the hidden byte some exported csvs start with, newline="" is what the csv module wants
    with open(SITES_CSV, newline="", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            if row["AREA"] == FOCUS_AREA:
                sites[row["SITE_ID"]] = row
    return sites


def main():
    # fresh empty table every time so the script can be rerun safely
    init_db()
    sites = load_sites()

    kept = 0
    skipped = 0

    # need an app context to use get_db outside of a request
    with app.app_context():
        db = get_db()
        cursor = db.cursor()

        with open(COUNTS_CSV, newline="", encoding="utf-8-sig") as f:
            for row in csv.DictReader(f):
                site = sites.get(row["SITE_ID"])

                # skip sites outside the lower thames, theres a couple from kent in the export
                if site is None:
                    skipped += 1
                    continue

                # skip rows with no actual number, these are zero catch surveys or ones that only give a rough band like "10 to 99"
                if row["ALL_RUNS"] == "" or row["SPECIES_NAME"] == "":
                    skipped += 1
                    continue

                # ? placeholders like lab 07 so values get escaped properly instead of glued into the sql string
                # site coords come from the sites file not the survey row bc the survey ones shift slightly each year
                cursor.execute(
                    "INSERT INTO survey_results VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    [
                        int(row["SITE_ID"]),
                        row["SITE_NAME"],
                        int(site["SITE_RANKED_EASTING"]),
                        int(site["SITE_RANKED_NORTHING"]),
                        int(row["SURVEY_ID"]),
                        row["EVENT_DATE"],
                        int(row["EVENT_DATE_YEAR"]),
                        row["SURVEY_METHOD"],
                        row["SPECIES_NAME"],
                        row["LATIN_NAME"],
                        int(row["ALL_RUNS"]),
                    ],
                )
                kept += 1

        # nothing is saved until commit
        db.commit()

    print("loaded", kept, "rows from", len(sites), "sites, skipped", skipped)


# only runs main when this file is run directly, not if something imports it
if __name__ == "__main__":
    main()