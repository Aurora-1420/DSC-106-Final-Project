// Level 4: the snow tape. Every measurement as a cell, rows can be re-sorted.

(() => {
  const container = document.querySelector("#tape-chart");
  const legendContainer = d3.select("#tape-legend");
  const MONTH_ORDER = [10, 11, 0, 1, 2, 3, 4, 5, 6];
  const COLUMN_COUNT = MONTH_ORDER.length * 2;
  const SPRING_FIRST_COLUMN = MONTH_ORDER.indexOf(3) * 2;
  const SPRING_LAST_COLUMN = MONTH_ORDER.indexOf(5) * 2 + 1;
  const colorScale = d3.scaleSequential()
    .domain([0, 100])
    .interpolator(d3.interpolateRgbBasis(["#0f1b30", "#27476f", "#7f9fc6", "#f5f9fd"]));

  let data = null;
  let sortKey = "year";
  let rowScale = null;
  let rows = null;

  function columnOf(date) {
    return MONTH_ORDER.indexOf(date.getMonth()) * 2 + (date.getDate() >= 15 ? 1 : 0);
  }

  function sortedYears() {
    const winters = [...data.winters];
    if (sortKey === "peak") winters.sort((a, b) => b.peak.pct - a.peak.pct);
    else if (sortKey === "spring") winters.sort((a, b) => b.spring - a.spring);
    else winters.sort((a, b) => a.year - b.year);
    return winters.map(winter => winter.year);
  }

  function render() {
    container.innerHTML = "";
    const width = Math.max(300, container.clientWidth);
    const narrow = width < 560;
    const margin = { top: 46, right: narrow ? 46 : 112, bottom: 8, left: narrow ? 46 : 60 };
    const cellHeight = narrow ? 22 : 28;
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = cellHeight * data.winters.length;
    const height = innerHeight + margin.top + margin.bottom;

    const svg = d3.select(container).append("svg")
      .attr("viewBox", `0 0 ${width} ${height}`).attr("width", width).attr("height", height)
      .attr("role", "img")
      .attr("aria-label", "Heatmap of snow cover for every winter and every measurement date. Brighter means more snow.");
    const root = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const columnScale = d3.scaleBand().domain(d3.range(COLUMN_COUNT)).range([0, innerWidth]).paddingInner(0.08);
    rowScale = d3.scaleBand().domain(sortedYears()).range([0, innerHeight]).paddingInner(0.12);

    const springLeft = columnScale(SPRING_FIRST_COLUMN);
    const springRight = columnScale(SPRING_LAST_COLUMN) + columnScale.bandwidth();
    root.append("path").attr("class", "tape-bracket")
      .attr("d", `M${springLeft},-30 V-36 H${springRight} V-30`);
    root.append("text").attr("class", "band-label")
      .attr("x", (springLeft + springRight) / 2).attr("y", -40).attr("text-anchor", "middle").text("Spring");
    root.append("rect").attr("class", "tape-spring-outline")
      .attr("x", springLeft - 3).attr("y", -4)
      .attr("width", springRight - springLeft + 6).attr("height", innerHeight + 8);

    root.append("g").selectAll("text").data(MONTH_ORDER).join("text")
      .attr("class", "tape-month")
      .attr("x", (month, index) => columnScale(index * 2))
      .attr("y", -12)
      .text(month => narrow ? d3.timeFormat("%b")(new Date(2002, month, 1)).slice(0, 1) : d3.timeFormat("%b")(new Date(2002, month, 1)));

    if (!narrow) {
      root.append("text").attr("class", "tape-header").classed("active", sortKey === "peak")
        .attr("x", innerWidth + 40).attr("y", -12).attr("text-anchor", "end").text("Peak");
    }
    root.append("text").attr("class", "tape-header").classed("active", sortKey === "spring")
      .attr("x", innerWidth + (narrow ? 42 : 100)).attr("y", -12).attr("text-anchor", "end").text("Spring");

    rows = root.append("g").selectAll("g").data(data.winters, winter => winter.year).join("g")
      .attr("class", "tape-row")
      .attr("transform", winter => `translate(0,${rowScale(winter.year)})`);

    rows.append("text").attr("class", "tape-year")
      .attr("x", -10).attr("y", rowScale.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end")
      .text(winter => winter.year);
    rows.filter(winter => Snow.YEAR_COLORS.has(winter.year)).append("rect")
      .attr("class", "tape-year-mark")
      .attr("x", -margin.left + 4).attr("y", 3).attr("width", 4).attr("height", rowScale.bandwidth() - 6).attr("rx", 2)
      .attr("fill", winter => Snow.colorForYear(winter.year));

    rows.selectAll("rect.cell").data(winter => winter.points.map(point => ({ year: winter.year, point }))).join("rect")
      .attr("class", "cell")
      .attr("x", cell => columnScale(columnOf(cell.point.date)))
      .attr("width", columnScale.bandwidth())
      .attr("height", rowScale.bandwidth())
      .attr("rx", 2)
      .attr("fill", cell => colorScale(cell.point.pct))
      .on("pointerenter pointermove", (event, cell) => Snow.showTooltip(event,
        `<div class="tt-date">${Snow.formatLongDate(cell.point.date)}</div><div class="tt-row"><span>Snow-covered</span><b>${Snow.percent(cell.point.pct)}</b></div>`))
      .on("pointerleave", Snow.hideTooltip);

    if (!narrow) {
      rows.append("text").attr("class", "tape-value")
        .attr("x", innerWidth + 40).attr("y", rowScale.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end")
        .text(winter => Snow.percent(winter.peak.pct));
    }
    rows.append("text").attr("class", "tape-value strong")
      .attr("x", innerWidth + (narrow ? 42 : 100)).attr("y", rowScale.bandwidth() / 2).attr("dy", "0.35em").attr("text-anchor", "end")
      .text(winter => Snow.percent(winter.spring));
  }

  function resort(newKey) {
    sortKey = newKey;
    d3.selectAll(".tape-controls .toggle").attr("aria-pressed", function () {
      return this.dataset.sort === sortKey ? "true" : "false";
    });
    rowScale.domain(sortedYears());
    rows.transition().duration(Snow.duration(900)).ease(d3.easeCubicInOut)
      .delay((winter, index) => Snow.duration(index * 25))
      .attr("transform", winter => `translate(0,${rowScale(winter.year)})`);
    d3.select(container).selectAll(".tape-header")
      .classed("active", function () { return this.textContent.toLowerCase() === sortKey; });
  }

  function renderLegend() {
    legendContainer.html("");
    legendContainer.append("span").attr("class", "control-label").text("Share of the Sierra that is white");
    const bar = legendContainer.append("div").attr("class", "legend-gradient");
    bar.style("background", `linear-gradient(to right, ${d3.range(0, 101, 10).map(value => colorScale(value)).join(", ")})`);
    const labels = legendContainer.append("div").attr("class", "legend-ticks");
    ["0%", "50%", "100%"].forEach(text => labels.append("span").text(text));
  }

  d3.selectAll(".tape-controls .toggle").on("click", function () {
    resort(this.dataset.sort);
  });

  Snow.ready.then(loaded => {
    data = loaded;
    render();
    renderLegend();
    Snow.onWidthChange(render);
  });
})();
