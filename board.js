// Level 3: every winter as a dot (peak vs spring), linked to a small season chart.

(() => {
  const container = document.querySelector("#board-chart");
  const detailContainer = document.querySelector("#board-detail-chart");
  const detailTitle = d3.select("#board-detail-title");
  const detailText = d3.select("#board-detail-text");
  const caption = d3.select("#board-caption");

  let data = null;
  let selectedYear = 2022;

  function dotColor(year) {
    return Snow.colorForYear(year, Snow.NEUTRAL_COLOR);
  }

  function highlightColor(year) {
    return Snow.colorForYear(year, Snow.FEATURED_COLOR);
  }

  function render() {
    container.innerHTML = "";
    const size = Snow.chartSize(container, 0.72, 300, 480);
    const margin = size.narrow
      ? { top: 20, right: 40, bottom: 46, left: 46 }
      : { top: 24, right: 60, bottom: 50, left: 56 };
    const innerWidth = size.width - margin.left - margin.right;
    const innerHeight = size.height - margin.top - margin.bottom;

    const svg = d3.select(container).append("svg")
      .attr("viewBox", `0 0 ${size.width} ${size.height}`)
      .attr("width", size.width).attr("height", size.height)
      .attr("role", "img")
      .attr("aria-label", "Scatter plot of each winter's peak snow cover against its average spring snow cover");
    const root = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3.scaleLinear().domain([50, 100]).range([0, innerWidth]);
    const y = d3.scaleLinear().domain([0, 50]).range([innerHeight, 0]);

    root.append("g").attr("class", "grid")
      .call(d3.axisLeft(y).ticks(5).tickSize(-innerWidth).tickFormat(""));
    root.append("g").attr("class", "axis").attr("transform", `translate(0,${innerHeight})`)
      .call(d3.axisBottom(x).ticks(5).tickFormat(value => `${value}%`).tickSizeOuter(0));
    root.append("g").attr("class", "axis")
      .call(d3.axisLeft(y).ticks(5).tickFormat(value => `${value}%`).tickSizeOuter(0));
    root.append("text").attr("class", "axis-title")
      .attr("x", innerWidth / 2).attr("y", innerHeight + 40).attr("text-anchor", "middle")
      .text("Peak snow cover that winter");
    root.append("text").attr("class", "axis-title")
      .attr("transform", "rotate(-90)").attr("x", -innerHeight / 2).attr("y", -40).attr("text-anchor", "middle")
      .text("Spring snow cover (Apr to Jun avg)");

    root.append("line").attr("class", "average-line")
      .attr("x1", 0).attr("x2", innerWidth)
      .attr("y1", y(data.springAverage)).attr("y2", y(data.springAverage));
    root.append("text").attr("class", "annotation muted")
      .attr("x", innerWidth - 4).attr("y", y(data.springAverage) - 8).attr("text-anchor", "end")
      .text(size.narrow ? `avg ${Snow.percent(data.springAverage)}` : `12-winter spring average: ${Snow.percent(data.springAverage)}`);

    const guessGroup = root.append("g").attr("class", "guess-layer");
    for (const [year, guess] of Snow.guesses) {
      const winter = data.byYear.get(year);
      guessGroup.append("line").attr("class", "guess-connector")
        .attr("x1", x(winter.peak.pct)).attr("x2", x(winter.peak.pct))
        .attr("y1", y(guess)).attr("y2", y(winter.spring));
      guessGroup.append("circle").attr("class", "guess-dot")
        .attr("cx", x(winter.peak.pct)).attr("cy", y(Math.min(50, guess))).attr("r", 7);
      if (size.narrow) continue;
      guessGroup.append("text").attr("class", "annotation muted")
        .attr("x", x(winter.peak.pct) - 12).attr("y", y(Math.min(50, guess))).attr("dy", "0.35em").attr("text-anchor", "end")
        .text(`your guess ${guess}%`);
    }

    const callout = data.byYear.get(2022);
    if (callout && !size.narrow) {
      root.append("text").attr("class", "annotation strong")
        .attr("x", x(callout.peak.pct) - 4).attr("y", y(callout.spring) + 30).attr("text-anchor", "end")
        .text("2nd-highest peak, below-average spring");
    }

    const dots = root.append("g").selectAll("g").data(data.winters, winter => winter.year).join("g")
      .attr("class", "winter-dot")
      .classed("selected", winter => winter.year === selectedYear)
      .attr("transform", winter => `translate(${x(winter.peak.pct)},${y(winter.spring)})`)
      .attr("tabindex", 0)
      .attr("role", "button")
      .attr("aria-label", winter => `${winter.year}: peak ${Snow.percent(winter.peak.pct)}, spring ${Snow.percent(winter.spring)}`);
    dots.append("circle").attr("class", "hit").attr("r", 18);
    dots.append("circle").attr("class", "dot-mark").attr("r", size.narrow ? 6 : 8)
      .attr("fill", winter => dotColor(winter.year));
    dots.append("text").attr("class", "dot-label")
      .attr("x", 12).attr("dy", "0.35em")
      .text(winter => winter.year);

    dots.on("pointerenter", (event, winter) => {
      select(winter.year);
      Snow.showTooltip(event, `<div class="tt-date">${winter.year}</div>
        <div class="tt-row"><span>Peak</span><b>${Snow.percent(winter.peak.pct)}</b></div>
        <div class="tt-row"><span>Spring</span><b>${Snow.percent(winter.spring)}</b></div>`);
    })
      .on("pointermove", (event, winter) => Snow.showTooltip(event, `<div class="tt-date">${winter.year}</div>
        <div class="tt-row"><span>Peak</span><b>${Snow.percent(winter.peak.pct)}</b></div>
        <div class="tt-row"><span>Spring</span><b>${Snow.percent(winter.spring)}</b></div>`))
      .on("pointerleave", Snow.hideTooltip)
      .on("click", (event, winter) => select(winter.year))
      .on("keydown", (event, winter) => {
        if (event.key === "Enter" || event.key === " ") { select(winter.year); event.preventDefault(); }
      });
  }

  function renderDetail() {
    detailContainer.innerHTML = "";
    const winter = data.byYear.get(selectedYear);
    detailTitle.html(`<i class="swatch" style="background:${highlightColor(selectedYear)}"></i>${selectedYear}`);
    detailText.text(`Peak ${Snow.percent(winter.peak.pct)} on ${Snow.formatLongDate(winter.peak.date)}. Spring averaged ${Snow.percent(winter.spring)}, ${Snow.rankSuffix(winter.springRank)} of ${data.winters.length} for spring snow.`);

    const chart = Snow.buildSeasonChart(detailContainer, {
      label: `Snow cover through the ${selectedYear} winter`,
      aspectRatio: 0.62, minHeight: 220, maxHeight: 300,
      margin: { top: 26, right: 40, bottom: 30, left: 40 }
    });
    const { root, x, y, line } = chart;
    root.append("g").selectAll("path").data(data.winters.filter(item => item.year !== selectedYear)).join("path")
      .attr("class", "year-line background-line")
      .attr("d", item => line(item.points));
    root.append("line").attr("class", "spring-mark")
      .attr("stroke", highlightColor(selectedYear))
      .attr("x1", x(Snow.SPRING_START_DAY)).attr("x2", x(Snow.SPRING_END_DAY))
      .attr("y1", y(winter.spring)).attr("y2", y(winter.spring));
    root.append("path").attr("class", "year-line featured-line")
      .attr("stroke", highlightColor(selectedYear))
      .attr("d", line(winter.points));
  }

  function select(year) {
    if (year === selectedYear) return;
    selectedYear = year;
    d3.select(container).selectAll(".winter-dot").classed("selected", winter => winter.year === selectedYear);
    renderDetail();
  }

  function renderCaption() {
    const byPeak = [...data.winters].sort((a, b) => b.peak.pct - a.peak.pct);
    const secondPeak = byPeak[1];
    const springLeader = [...data.winters].sort((a, b) => b.spring - a.spring);
    const surprise = data.winters.find(winter => winter.year === 2017);
    caption.text(`Higher peaks lean toward snowier springs, but loosely. ${secondPeak.year} had the second-highest peak and a ${secondPeak.spring < data.springAverage ? "below" : "above"}-average spring. ${surprise.year} peaked lower than most and still had the ${Snow.ordinal(surprise.springRank).replace("highest", "snowiest")} spring.${springLeader[0].year === byPeak[0].year ? ` Only ${byPeak[0].year} topped both lists.` : ""}`);
  }

  Snow.ready.then(loaded => {
    data = loaded;
    render();
    renderDetail();
    renderCaption();
    Snow.events.on("guess.board", render);
    Snow.onWidthChange(() => { render(); renderDetail(); });
  });
})();
