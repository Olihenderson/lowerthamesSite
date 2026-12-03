-- wipes the old table first so running load_data.py again doesnt double up the rows
DROP TABLE if EXISTS survey_results;

-- one flat table like i planned in part 1, one row per species caught on each survey
CREATE TABLE survey_results (
    site_id integer,
    site_name text,
    easting integer,
    northing integer,
    survey_id integer,
    survey_date text,
    year integer,
    method text,
    species text,
    latin_name text,
    fish_count integer
);