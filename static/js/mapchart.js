// map size, the height gets worked out from the data so the map isnt stretched
const mapWidth = 900;
const mapMargin = 40;

// a few town names so ppl can tell where they are, placed on the survey site nearest each town
const mapPlaces = [
    { name: "Maidenhead", easting: 490401, northing: 182741 },
    { name: "Windsor", easting: 496929, northing: 177861 },
    { name: "Staines", easting: 503578, northing: 169747 },
    { name: "Shepperton", easting: 507169, northing: 165805 },
    { name: "Molesey", easting: 514927, northing: 168955 },
];

// these get set once in setUpMap and reused every time the map updates
let mapX = null;
let mapY = null;
let mapHeight = 0;

// builds the empty map once using every site so the scales never change when the year changes
// allSites is the list from /api/sites/ with no year, onSiteClick is the function to call when a circle is clicked
function setUpMap(allSites, onSiteClick) {
    const eastings = allSites.map(function (d) { return d.easting; });
    const northings = allSites.map(function (d) { return d.northing; });
    const minE = d3.min(eastings);
    const maxE = d3.max(eastings);
    const minN = d3.min(northings);
    const maxN = d3.max(northings);

    // eastings and northings are both metres so we use the same scale for both
    // that keeps the map the right shape instead of squashing it to fit a box
    const metresPerPixel = (maxE - minE) / (mapWidth - 2 * mapMargin);
    mapHeight = Math.round((maxN - minN) / metresPerPixel) + 2 * mapMargin;

    mapX = d3.scaleLinear()
        .domain([minE, maxE])
        .range([mapMargin, mapWidth - mapMargin]);

    // y range is flipped bc northing goes up the page but svg y goes down the page
    mapY = d3.scaleLinear()
        .domain([minN, maxN])
        .range([mapHeight - mapMargin, mapMargin]);

    const container = d3.select("#map-chart");
    container.selectAll("*").remove();
    const svg = container.append("svg").attr("viewBox", "0 0 " + mapWidth + " " + mapHeight);

    // clicking empty space on the map clears the selected site
    svg.append("rect")
        .attr("class", "map-background")
        .attr("width", mapWidth)
        .attr("height", mapHeight)
        .on("click", function () { onSiteClick(null); });

    // faint 5km grid lines, the national grid is in metres so every 5000 is 5km
    const grid = svg.append("g").attr("class", "map-grid");
    for (let e = Math.ceil(minE / 5000) * 5000; e <= maxE; e += 5000) {
        grid.append("line").attr("x1", mapX(e)).attr("x2", mapX(e)).attr("y1", 0).attr("y2", mapHeight);
    }
    for (let n = Math.ceil(minN / 5000) * 5000; n <= maxN; n += 5000) {
        grid.append("line").attr("x1", 0).attr("x2", mapWidth).attr("y1", mapY(n)).attr("y2", mapY(n));
    }

    // group the circles go in, filled by drawMap
    svg.append("g").attr("class", "map-sites");

    // town labels, added after the circles so they sit on top and dont get hidden
    svg.append("g")
        .attr("class", "map-places")
        .selectAll("text")
        .data(mapPlaces)
        .join("text")
        .attr("x", function (d) { return mapX(d.easting); })
        .attr("y", function (d) { return mapY(d.northing) - 22; })
        .text(function (d) { return d.name; });

    // scale bar in the bottom left, 5km long, so ppl get a sense of distance
    const bar = svg.append("g")
        .attr("class", "map-scale")
        .attr("transform", "translate(" + mapMargin + "," + (mapHeight - 12) + ")");
    bar.append("line").attr("x1", 0).attr("x2", 5000 / metresPerPixel);
    bar.append("text").attr("x", 5000 / metresPerPixel + 6).attr("dy", "0.35em").text("5 km");
}

// colours and sizes the circles for the current filter
// allSites gives every site a spot on the map, yearSites is /api/sites/?year= so only sites surveyed that year
function drawMap(allSites, yearSites, selectedSiteId, onSiteClick) {
    // look up table from site id to that years total, sites missing from it werent surveyed
    const totals = {};
    yearSites.forEach(function (d) { totals[d.site_id] = d.total; });

    // sqrt scale so the circle area matches the fish count, a plain linear radius would exaggerate big sites
    const r = d3.scaleSqrt()
        .domain([0, d3.max(yearSites, function (d) { return d.total; }) || 1])
        .range([0, 28]);

    d3.select("#map-chart .map-sites")
        .selectAll("circle")
        .data(allSites, function (d) { return d.site_id; })
        .join("circle")
        .attr("cx", function (d) { return mapX(d.easting); })
        .attr("cy", function (d) { return mapY(d.northing); })
        // classed adds or removes a css class depending on whether the function returns true
        .classed("site", true)
        .classed("not-surveyed", function (d) { return totals[d.site_id] === undefined; })
        .classed("selected", function (d) { return d.site_id === selectedSiteId; })
        .on("click", function (event, d) {
            // stop the click reaching the background rect, otherwise it would clear the selection straight away
            event.stopPropagation();
            onSiteClick(d.site_id);
        })
        .transition()
        .duration(600)
        .attr("r", function (d) {
            // unsurveyed sites get a small hollow dot so you can still see where they are
            if (totals[d.site_id] === undefined) {
                return 4;
            }
            return Math.max(4, r(totals[d.site_id]));
        });

    // hover tooltip, says not surveyed instead of 0 so ppl dont think the river was empty
    d3.select("#map-chart .map-sites")
        .selectAll("circle")
        .selectAll("title")
        .data(function (d) { return [d]; })
        .join("title")
        .text(function (d) {
            if (totals[d.site_id] === undefined) {
                return d.site_name + ": not surveyed";
            }
            return d.site_name + ": " + totals[d.site_id].toLocaleString() + " fish";
        });
}