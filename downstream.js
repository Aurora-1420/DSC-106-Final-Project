// "Downstream: where the snow goes": drag-to-compare Lake Oroville satellite images,
// each labeled with the peak Sierra snow cover of the winter before it.

(() => {
  // date -> display label. Images: images/oroville_<date>.jpg (saved by the notebook cell)
  const DATES = [
    ["2014-09-01", "Sept 2014"], ["2015-09-01", "Sept 2015"], ["2017-06-01", "June 2017"],
    ["2019-06-01", "June 2019"], ["2021-09-01", "Sept 2021"], ["2022-09-01", "Sept 2022"],
    ["2023-06-01", "June 2023"], ["2024-06-01", "June 2024"],
  ];
  const DEFAULT = ["2021-09-01", "2023-06-01"];
  const labelOf = new Map(DATES);
  const imgPath = d => `images/oroville_${d}.jpg`;
  // water year: Oct-Sep. A June or Sept image follows the winter of that same water year.
  const waterYear = d => { const [y, m] = d.split("-").map(Number); return m >= 10 ? y + 1 : y; };

  const box = d3.select("#oro-compare");
  const right = box.select(".compare-right");
  const handle = box.select(".compare-handle");
  let peakSnow = new Map();
  let pos = 50; // divider position, % from left

  function setPos(p) {
    pos = Math.max(0, Math.min(100, p));
    right.style("clip-path", `inset(0 0 0 ${pos}%)`);
    handle.style("left", `${pos}%`);
  }

  function snowText(d) {
    const v = peakSnow.get(waterYear(d));
    return v == null ? "" : `<span>Winter before: peak ${v.toFixed(0)}% of Sierra snow-covered</span>`;
  }

  function show() {
    const l = d3.select("#oro-left").property("value");
    const r = d3.select("#oro-right").property("value");
    d3.select("#oro-img-left").attr("src", imgPath(l)).attr("alt", `Lake Oroville, ${labelOf.get(l)}`);
    d3.select("#oro-img-right").attr("src", imgPath(r)).attr("alt", `Lake Oroville, ${labelOf.get(r)}`);
    d3.select("#oro-label-left").html(`<b>${labelOf.get(l)}</b>${snowText(l)}`);
    d3.select("#oro-label-right").html(`<b>${labelOf.get(r)}</b>${snowText(r)}`);
  }

  // dropdowns
  for (const [id, def] of [["#oro-left", DEFAULT[0]], ["#oro-right", DEFAULT[1]]]) {
    d3.select(id).selectAll("option").data(DATES).join("option")
      .attr("value", d => d[0]).text(d => d[1])
      .property("selected", d => d[0] === def);
    d3.select(id).on("change", show);
  }
  d3.select("#oro-reset").on("click", () => {
    d3.select("#oro-left").property("value", DEFAULT[0]);
    d3.select("#oro-right").property("value", DEFAULT[1]);
    setPos(50); show();
  });

  // dragging anywhere on the image moves the divider
  const fromEvent = e => {
    const rect = box.node().getBoundingClientRect();
    return ((e.clientX - rect.left) / rect.width) * 100;
  };
  box.on("pointerdown", e => { box.node().setPointerCapture(e.pointerId); setPos(fromEvent(e)); box.classed("dragging", true); })
     .on("pointermove", e => { if (box.classed("dragging")) setPos(fromEvent(e)); })
     .on("pointerup pointercancel", () => box.classed("dragging", false))
     .on("keydown", e => {
       if (e.key === "ArrowLeft") { setPos(pos - 5); e.preventDefault(); }
       if (e.key === "ArrowRight") { setPos(pos + 5); e.preventDefault(); }
     });

  // missing images -> friendly message
  d3.select("#oro-img-left").on("error", () => box.classed("missing", true).select(".compare-msg").attr("hidden", null));
  d3.select("#oro-img-left").on("load", () => box.classed("missing", false).select(".compare-msg").attr("hidden", true));

  // peak snow per water year, from the same CSV as the line chart
  d3.csv("data/sierra_snow_timeseries.csv").then(rows => {
        peakSnow = d3.rollup(rows.filter(d => d.pct_snow !== "" && d.pct_snow !== "nan"),
      v => { const apr = v.find(d => d.date.slice(5) === "04-01"); return apr ? +apr.pct_snow : null; },
      d => +d.water_year);
    show();
  }).catch(() => show());

  setPos(50);
  show();
})();