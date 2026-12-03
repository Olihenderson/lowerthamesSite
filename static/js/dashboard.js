// what the user has picked, every chart reads from these so they all stay in sync
let years = [];
let selectedYear = null;

// adds ?year= to an api url when a year is picked, null means all years so no parameter
function withYear(url) {
    if (selectedYear === null) {
        return url;
    }
    return url + "?year=" + selectedYear;
}

// asks flask for fresh data and redraws, called on page load and whenever the slider moves
function updateDashboard() {
    let label = "All years";
    if (selectedYear !== null) {
        label = selectedYear;
    }
    d3.select("#year-label").text(label);
    d3.select("#chart-title").text("Fish caught by species, " + label.toString().toLowerCase());

    // d3.json fetches the url and turns the json response back into a javascript array
    d3.json(withYear("/api/species/")).then(function (data) {
        drawBarChart(data);
    });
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

// first thing on page load, find out which years exist then draw everything
d3.json("/api/years/").then(function (data) {
    years = data;
    setUpSlider();
    updateDashboard();
});