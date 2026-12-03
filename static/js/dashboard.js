// what the user has picked, every chart reads from these so they all stay in sync
let years = [];
let selectedYear = null;
let selectedSiteId = null;

// every site with its position, loaded once and used to lay out the map
let allSites = [];

// adds ?year= to an api url when a year is picked, null means all years so no parameter
function withYear(url) {
    if (selectedYear === null) {
        return url;
    }
    return url + "?year=" + selectedYear;
}

// called by the map when a circle is clicked, or with null when the background or reset button is clicked
// clicking the site thats already selected deselects it
function selectSite(siteId) {
    if (siteId === selectedSiteId) {
        selectedSiteId = null;
    } else {
        selectedSiteId = siteId;
    }
    updateDashboard();
}

// asks flask for fresh data and redraws everything, called on load and whenever a filter changes
function updateDashboard() {
    let yearText = "All years";
    if (selectedYear !== null) {
        yearText = String(selectedYear);
    }
    d3.select("#year-label").text(yearText);


    // point the download button at the export endpoint with the same filters the charts are using
    let exportUrl = withYear("/api/export/");
    if (selectedSiteId !== null) {
        if (selectedYear === null) {
            exportUrl = exportUrl + "?site=" + selectedSiteId;
        } else {
            exportUrl = exportUrl + "&site=" + selectedSiteId;
        }
    }
    d3.select("#download-csv").attr("href", exportUrl);
    

    // reset button only shows when a site is picked
    d3.select("#clear-site").classed("hidden", selectedSiteId === null);

    // map always shows every site for the chosen year
    d3.json(withYear("/api/sites/")).then(function (yearSites) {
        drawMap(allSites, yearSites, selectedSiteId, selectSite);
    });

    // bar chart shows either the whole river or just the clicked site
    if (selectedSiteId === null) {
        d3.select("#chart-title").text("Fish caught by species, whole river, " + yearText.toLowerCase());
        d3.json(withYear("/api/species/")).then(function (data) {
            drawBarChart(data);
        });
    } else {
        d3.json(withYear("/api/sites/" + selectedSiteId + "/")).then(function (site) {
            d3.select("#chart-title").text("Fish caught at " + site.site_name + ", " + yearText.toLowerCase());
            drawBarChart(site.species);
        });
    }
}

// slider positions are 0 to years.length, each position is a year and the last one is all years
// this way the gap in 2021 doesnt leave a dead spot on the slider
function setUpSlider() {
    const slider = d3.select("#year-slider")
        .attr("min", 0)
        .attr("max", years.length)
        .property("value", years.length);

    // tick labels under the slider so ppl know what each position is
    const tickLabels = years.slice();
    tickLabels.push("All");
    d3.select("#slider-ticks")
        .selectAll("span")
        .data(tickLabels)
        .join("span")
        .text(function (d) { return d; });

    // input fires while dragging, so the charts update live
    slider.on("input", function () {
        const position = +this.value;
        if (position === years.length) {
            selectedYear = null;
        } else {
            selectedYear = years[position];
        }
        updateDashboard();
    });
}

// reset button under the map clears the clicked site
d3.select("#clear-site").on("click", function () {
    selectedSiteId = null;
    updateDashboard();
});

// first thing on page load, get the years and every site position, then draw everything
// promise.all waits for both requests to finish before carrying on
Promise.all([d3.json("/api/years/"), d3.json("/api/sites/")]).then(function (results) {
    years = results[0];
    allSites = results[1];
    setUpSlider();
    setUpMap(allSites, selectSite);
    updateDashboard();
});