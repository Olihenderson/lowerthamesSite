// sizes for the chart, left margin is big bc the species names go down the left hand side
const barMargin = { top: 10, right: 70, bottom: 30, left: 180 };
const barWidth = 900;
const barRowHeight = 26;

// draws the bar chart the first time and updates it every time after that
// data is the list from /api/species/ e.g. [{species: "Minnow", total: 4007}, ...]
function drawBarChart(data) {
    const container = d3.select("#bar-chart");

    // no rows means nothing was caught for this filter, show a message instead of an empty chart
    if (data.length === 0) {
        container.selectAll("*").remove();
        container.append("p").attr("class", "empty-message").text("No fish recorded for this selection.");
        return;
    }

    // chart gets taller or shorter depending how many species there are
    const height = barMargin.top + barMargin.bottom + data.length * barRowHeight;

    // only make the svg once, after that we reuse it so the bars can animate between years
    let svg = container.select("svg");
    if (svg.empty()) {
        container.selectAll("*").remove();
        svg = container.append("svg");
        svg.append("g").attr("class", "bars");
        svg.append("g").attr("class", "labels");
        svg.append("g").attr("class", "x-axis");
        svg.append("g").attr("class", "y-axis");
    }

    // viewBox means the svg scales to fit the panel width instead of being a fixed size
    svg.attr("viewBox", "0 0 " + barWidth + " " + height);

    // x scale turns a fish count into a bar length in pixels
    const x = d3.scaleLinear()
        .domain([0, d3.max(data, function (d) { return d.total; })])
        .range([barMargin.left, barWidth - barMargin.right]);

    // y scale gives each species its own row, padding leaves a gap between bars
    const y = d3.scaleBand()
        .domain(data.map(function (d) { return d.species; }))
        .range([barMargin.top, height - barMargin.bottom])
        .padding(0.15);

    // the data join, d3 matches bars to species by name so the same bar moves when the year changes
    // enter makes bars for new species, update moves existing ones, exit removes species that vanished
    svg.select(".bars")
        .selectAll("rect")
        .data(data, function (d) { return d.species; })
        .join(
            function (enter) {
                return enter.append("rect")
                    .attr("class", "bar")
                    .attr("x", x(0))
                    .attr("y", function (d) { return y(d.species); })
                    .attr("height", y.bandwidth())
                    .attr("width", 0);
            },
            function (update) { return update; },
            function (exit) { return exit.transition().duration(300).attr("width", 0).remove(); }
        )
        .transition()
        .duration(600)
        .attr("y", function (d) { return y(d.species); })
        .attr("height", y.bandwidth())
        .attr("width", function (d) { return x(d.total) - x(0); });

    // tooltip on hover, title is the simplest built in browser tooltip
    svg.select(".bars").selectAll("rect")
        .selectAll("title")
        .data(function (d) { return [d]; })
        .join("title")
        .text(function (d) { return d.species + ": " + d.total.toLocaleString() + " fish"; });

    // the number at the end of each bar so you dont have to read it off the axis
    svg.select(".labels")
        .selectAll("text")
        .data(data, function (d) { return d.species; })
        .join("text")
        .attr("class", "bar-label")
        .attr("dy", "0.35em")
        .transition()
        .duration(600)
        .attr("x", function (d) { return x(d.total) + 6; })
        .attr("y", function (d) { return y(d.species) + y.bandwidth() / 2; })
        .text(function (d) { return d.total.toLocaleString(); });

    // axes, d3 draws the ticks and lines for us
    svg.select(".x-axis")
        .attr("transform", "translate(0," + (height - barMargin.bottom) + ")")
        .transition()
        .duration(600)
        .call(d3.axisBottom(x).ticks(6));

    svg.select(".y-axis")
        .attr("transform", "translate(" + barMargin.left + ",0)")
        .transition()
        .duration(600)
        .call(d3.axisLeft(y).tickSizeOuter(0));
}