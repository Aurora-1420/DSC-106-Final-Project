// Level 5: drag-to-compare Lake Oroville satellite images, labeled with that water year's spring snow.

(() => {
  const DATES = [
    ["2015-09-01", "Sept 2015"],
    ["2021-09-01", "Sept 2021"],
    ["2022-09-01", "Sept 2022"],
    ["2023-06-01", "June 2023"],
    ["2024-06-01", "June 2024"]
  ];
  const DEFAULT_PAIR = ["2022-09-01", "2023-06-01"];
  const labelOf = new Map(DATES);
  const box = d3.select("#oro-compare");
  const slider = makeCompare(box.node());
  let springByYear = new Map();

  function imagePath(date) {
    return `images/oroville_${date}.jpg`;
  }

  function waterYear(date) {
    const [year, month] = date.split("-").map(Number);
    return month >= 10 ? year + 1 : year;
  }

  function tagHtml(date) {
    const year = waterYear(date);
    const spring = springByYear.get(year);
    const swatch = Snow.YEAR_COLORS.has(year) ? `<i class="swatch" style="background:${Snow.colorForYear(year)}"></i>` : "";
    const snowLine = spring == null ? "" : `<span>Spring snow that year: ${Snow.percent(spring)}</span>`;
    return `${swatch}<b>${labelOf.get(date)}</b>${snowLine}`;
  }

  function show() {
    const leftDate = d3.select("#oro-left").property("value");
    const rightDate = d3.select("#oro-right").property("value");
    d3.select("#oro-img-left").attr("src", imagePath(leftDate)).attr("alt", `Lake Oroville from space, ${labelOf.get(leftDate)}`);
    d3.select("#oro-img-right").attr("src", imagePath(rightDate)).attr("alt", `Lake Oroville from space, ${labelOf.get(rightDate)}`);
    d3.select("#oro-label-left").html(tagHtml(leftDate));
    d3.select("#oro-label-right").html(tagHtml(rightDate));
  }

  [["#oro-left", DEFAULT_PAIR[0]], ["#oro-right", DEFAULT_PAIR[1]]].forEach(([selector, defaultDate]) => {
    d3.select(selector).attr("aria-label", selector === "#oro-left" ? "Left image date" : "Right image date")
      .selectAll("option").data(DATES).join("option")
      .attr("value", date => date[0]).text(date => date[1])
      .property("selected", date => date[0] === defaultDate);
    d3.select(selector).on("change", show);
  });

  d3.select("#oro-reset").on("click", () => {
    d3.select("#oro-left").property("value", DEFAULT_PAIR[0]);
    d3.select("#oro-right").property("value", DEFAULT_PAIR[1]);
    slider.setPosition(50);
    show();
  });

  d3.select("#oro-img-left")
    .on("error", () => { box.classed("missing", true); box.select(".compare-missing").attr("hidden", null); })
    .on("load", () => { box.classed("missing", false); box.select(".compare-missing").attr("hidden", true); });

  Snow.ready.then(data => {
    springByYear = new Map(data.winters.map(winter => [winter.year, winter.spring]));
    show();
  }).catch(show);

  show();
})();
