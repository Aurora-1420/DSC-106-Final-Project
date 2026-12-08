// Shared data, colors, scales, and helpers used by every section.

const Snow = (() => {
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const YEAR_COLORS = new Map([[2015, "#e8692a"], [2023, "#3f9be8"]]);
  const FEATURED_COLOR = "#2fae7a";
  const NEUTRAL_COLOR = "#5d6c84";
  const MYSTERY_COLOR = "#e4ebf5";

  const SPRING_START_DAY = 182;
  const SPRING_END_DAY = 258;
  const X_DOMAIN = [24, 292];
  const MONTH_TICKS = [11, 12, 1, 2, 3, 4, 5, 6, 7];

  const events = d3.dispatch("guess", "select");
  const guesses = new Map();

  const formatShortDate = d3.timeFormat("%b %-d");
  const formatLongDate = d3.timeFormat("%b %-d, %Y");

  function duration(milliseconds) {
    return motionQuery.matches ? 0 : milliseconds;
  }

  function prefersReducedMotion() {
    return motionQuery.matches;
  }

  function colorForYear(year, fallbackColor) {
    return YEAR_COLORS.get(year) || fallbackColor || NEUTRAL_COLOR;
  }

  function dayOfMonthStart(month) {
    const waterYearStart = new Date(2001, 9, 1);
    const target = new Date(month >= 10 ? 2001 : 2002, month - 1, 1);
    return Math.round((target - waterYearStart) / 864e5);
  }

  function monthLabel(month) {
    return d3.timeFormat("%b")(new Date(2002, month - 1, 1));
  }

  function percent(value) {
    return `${Math.round(value)}%`;
  }

  function ordinal(number) {
    const words = ["", "highest", "second-highest", "third-highest", "fourth-highest", "fifth-highest"];
    if (number < words.length) {
      return words[number];
    }
    return `${number}th-highest`;
  }

  function rankSuffix(number) {
    const lastTwo = number % 100;
    if (lastTwo >= 11 && lastTwo <= 13) return `${number}th`;
    const last = number % 10;
    if (last === 1) return `${number}st`;
    if (last === 2) return `${number}nd`;
    if (last === 3) return `${number}rd`;
    return `${number}th`;
  }

  function pointOnOrBefore(points, day) {
    let found = null;
    for (const point of points) {
      if (point.day <= day) {
        found = point;
      }
    }
    return found;
  }

  function pointOn(points, monthDayKey) {
    return points.find(point => point.dateKey.slice(5) === monthDayKey);
  }

  const ready = d3.csv("data/sierra_snow_timeseries.csv", row => ({
    year: +row.water_year,
    date: new Date(row.date + "T00:00:00"),
    dateKey: row.date,
    pct: row.pct_snow === "" || row.pct_snow === "nan" ? NaN : +row.pct_snow,
    day: +row.day_of_wy
  })).then(rows => {
    const validRows = rows.filter(row => !isNaN(row.pct));
    const winters = d3.groups(validRows, row => row.year).map(([year, points]) => {
      points.sort((a, b) => a.day - b.day);
      const springPoints = points.filter(point => {
        const month = point.date.getMonth();
        return month >= 3 && month <= 5;
      });
      return {
        year,
        points,
        peak: d3.greatest(points, point => point.pct),
        spring: d3.mean(springPoints, point => point.pct),
        april1: pointOn(points, "04-01"),
        june1: pointOn(points, "06-01")
      };
    }).sort((a, b) => a.year - b.year);

    const peaksDescending = winters.map(winter => winter.peak.pct).sort(d3.descending);
    const springsDescending = winters.map(winter => winter.spring).sort(d3.descending);
    for (const winter of winters) {
      winter.peakRank = peaksDescending.indexOf(winter.peak.pct) + 1;
      winter.springRank = springsDescending.indexOf(winter.spring) + 1;
    }

    return {
      winters,
      byYear: new Map(winters.map(winter => [winter.year, winter])),
      springAverage: d3.mean(winters, winter => winter.spring),
      peakExtent: d3.extent(winters, winter => winter.peak.pct),
      springExtent: d3.extent(winters, winter => winter.spring)
    };
  });

  ready.catch(error => {
    console.error(error);
    d3.selectAll(".chart").append("p").attr("class", "chart-message")
      .text("Couldn't load data/sierra_snow_timeseries.csv. Check that the file is in the data/ folder.");
  });

  const tooltip = d3.select("#tooltip");

  function showTooltip(event, html) {
    tooltip.attr("hidden", null).html(html);
    const tooltipNode = tooltip.node();
    const tooltipWidth = tooltipNode.offsetWidth;
    const tooltipHeight = tooltipNode.offsetHeight;
    let left = event.clientX + 16;
    if (left + tooltipWidth > window.innerWidth - 8) {
      left = event.clientX - tooltipWidth - 16;
    }
    let top = event.clientY - tooltipHeight - 12;
    if (top < 8) {
      top = event.clientY + 20;
    }
    tooltip.style("left", `${Math.max(8, left)}px`).style("top", `${top}px`);
  }

  function hideTooltip() {
    tooltip.attr("hidden", true);
  }

  function chartSize(container, aspectRatio, minHeight, maxHeight) {
    const width = Math.max(280, Math.round(container.clientWidth));
    const height = Math.round(Math.max(minHeight, Math.min(maxHeight, width * aspectRatio)));
    const narrow = width < 560;
    return { width, height, narrow };
  }

  function buildSeasonChart(container, options) {
    const size = chartSize(container, options.aspectRatio || 0.48, options.minHeight || 260, options.maxHeight || 440);
    const margin = options.margin || (size.narrow
      ? { top: 28, right: 34, bottom: 32, left: 40 }
      : { top: 30, right: 64, bottom: 36, left: 52 });
    const innerWidth = size.width - margin.left - margin.right;
    const innerHeight = size.height - margin.top - margin.bottom;

    const svg = d3.select(container).append("svg")
      .attr("class", "season-chart")
      .attr("viewBox", `0 0 ${size.width} ${size.height}`)
      .attr("width", size.width)
      .attr("height", size.height)
      .attr("role", "img")
      .attr("aria-label", options.label);

    const root = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);
    const x = d3.scaleLinear().domain(X_DOMAIN).range([0, innerWidth]);
    const y = d3.scaleLinear().domain([0, 100]).range([innerHeight, 0]);

    root.append("rect").attr("class", "spring-band")
      .attr("x", x(SPRING_START_DAY)).attr("width", x(SPRING_END_DAY) - x(SPRING_START_DAY))
      .attr("y", 0).attr("height", innerHeight);
    root.append("text").attr("class", "band-label")
      .attr("x", (x(SPRING_START_DAY) + x(SPRING_END_DAY)) / 2).attr("y", -10)
      .attr("text-anchor", "middle").text("Spring");

    root.append("g").attr("class", "grid")
      .call(d3.axisLeft(y).tickValues([0, 25, 50, 75, 100]).tickSize(-innerWidth).tickFormat(""));

    const monthsToShow = size.narrow ? [11, 1, 3, 5, 7] : MONTH_TICKS;
    root.append("g").attr("class", "axis")
      .attr("transform", `translate(0,${innerHeight})`)
      .call(d3.axisBottom(x).tickValues(monthsToShow.map(dayOfMonthStart))
        .tickFormat((day, index) => monthLabel(monthsToShow[index])).tickSizeOuter(0));
    root.append("g").attr("class", "axis")
      .call(d3.axisLeft(y).tickValues([0, 25, 50, 75, 100]).tickFormat(value => `${value}%`).tickSizeOuter(0));

    const line = d3.line()
      .x(point => x(point.day))
      .y(point => y(point.pct))
      .curve(d3.curveMonotoneX);

    return { svg, root, x, y, line, innerWidth, innerHeight, margin, width: size.width, height: size.height, narrow: size.narrow };
  }

  function spreadLabels(selection, minimumGap) {
    const nodes = selection.nodes().sort((a, b) => +a.getAttribute("y") - +b.getAttribute("y"));
    let previousY = -Infinity;
    for (const node of nodes) {
      const wantedY = +node.getAttribute("y");
      const placedY = Math.max(wantedY, previousY + minimumGap);
      node.setAttribute("y", placedY);
      previousY = placedY;
    }
  }

  function onWidthChange(callback) {
    let lastWidth = window.innerWidth;
    let pending = null;
    window.addEventListener("resize", () => {
      if (Math.abs(window.innerWidth - lastWidth) < 30) return;
      clearTimeout(pending);
      pending = setTimeout(() => {
        lastWidth = window.innerWidth;
        callback();
      }, 180);
    });
  }

  return {
    ready, events, guesses,
    YEAR_COLORS, FEATURED_COLOR, NEUTRAL_COLOR, MYSTERY_COLOR,
    SPRING_START_DAY, SPRING_END_DAY, X_DOMAIN,
    duration, prefersReducedMotion, colorForYear, percent, ordinal, rankSuffix,
    formatShortDate, formatLongDate, pointOnOrBefore,
    showTooltip, hideTooltip, buildSeasonChart, spreadLabels, chartSize, onWidthChange
  };
})();
