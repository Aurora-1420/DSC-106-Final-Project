// Level 1: one winter (2023) builds over time with a play button and a scrubber.

(() => {
  const PRIMER_YEAR = 2023;
  const PLAY_DURATION = 7000;
  const container = document.querySelector("#primer-chart");
  const playButton = d3.select("#primer-play");
  const scrubber = d3.select("#primer-scrub");
  const readout = d3.select("#primer-readout");

  let data = null;
  let winter = null;
  let chart = null;
  let revealDay = Snow.X_DOMAIN[0];
  let playTimer = null;
  let hasAutoPlayed = false;

  function render() {
    container.innerHTML = "";
    chart = Snow.buildSeasonChart(container, {
      label: `Line chart of Sierra Nevada snow cover through the ${PRIMER_YEAR} winter`
    });
    const { root, x, y, line, innerHeight } = chart;
    const color = Snow.colorForYear(PRIMER_YEAR);
    const springLeft = x(Snow.SPRING_START_DAY);
    const springRight = x(Snow.SPRING_END_DAY);

    root.append("defs").append("clipPath").attr("id", "primer-clip")
      .append("rect").attr("class", "clip-rect")
      .attr("x", -10).attr("y", -20).attr("height", innerHeight + 40);

    root.append("line").attr("class", "average-line")
      .attr("x1", springLeft).attr("x2", springRight)
      .attr("y1", y(data.springAverage)).attr("y2", y(data.springAverage));
    root.append("text").attr("class", "annotation muted")
      .attr("x", springRight + 6).attr("y", y(data.springAverage)).attr("dy", "0.35em")
      .text(Snow.percent(data.springAverage));

    root.append("path").attr("class", "year-line featured-line")
      .attr("clip-path", "url(#primer-clip)")
      .attr("stroke", color)
      .attr("d", line(winter.points));

    const peakGroup = root.append("g").attr("class", "annotation-group peak-note");
    peakGroup.append("circle").attr("class", "ring")
      .attr("cx", x(winter.peak.day)).attr("cy", y(winter.peak.pct)).attr("r", 9);
    const peakLabelAnchor = chart.narrow ? "end" : "start";
    const peakLabelX = chart.narrow ? x(winter.peak.day) - 14 : x(winter.peak.day) + 14;
    peakGroup.append("text").attr("class", "annotation")
      .attr("x", peakLabelX).attr("y", y(winter.peak.pct) - 4).attr("text-anchor", peakLabelAnchor)
      .text(`Peak: ${Snow.percent(winter.peak.pct)} on ${Snow.formatShortDate(winter.peak.date)}`);

    const springGroup = root.append("g").attr("class", "annotation-group spring-note");
    springGroup.append("line").attr("class", "spring-mark")
      .attr("stroke", color)
      .attr("x1", springLeft).attr("x2", springRight)
      .attr("y1", y(winter.spring)).attr("y2", y(winter.spring));
    springGroup.append("text").attr("class", "annotation")
      .attr("x", springRight + 6).attr("y", y(winter.spring)).attr("dy", "0.35em")
      .text(Snow.percent(winter.spring));
    springGroup.append("text").attr("class", "annotation strong")
      .attr("x", (springLeft + springRight) / 2).attr("y", y(winter.spring) - 12)
      .attr("text-anchor", "middle")
      .text(`Spring average: ${Snow.percent(winter.spring)}`);

    root.append("circle").attr("class", "head-dot").attr("r", 6).attr("fill", color);

    update(revealDay);
  }

  function update(day) {
    revealDay = day;
    if (!chart) return;
    const { root, x, y } = chart;
    root.select(".clip-rect").attr("width", Math.max(0, x(day) + 10));
    root.select(".peak-note").classed("visible", day >= winter.peak.day);
    root.select(".spring-note").classed("visible", day >= Snow.SPRING_END_DAY);
    const current = Snow.pointOnOrBefore(winter.points, day) || winter.points[0];
    root.select(".head-dot").attr("cx", x(current.day)).attr("cy", y(current.pct));
    readout.text(`${Snow.formatLongDate(current.date)}: ${Snow.percent(current.pct)} snow-covered`);
    scrubber.property("value", day);
  }

  function setPlaying(isPlaying) {
    playButton.classed("is-playing", isPlaying)
      .attr("aria-label", isPlaying ? "Pause" : `Play the ${PRIMER_YEAR} winter`)
      .select(".play-text").text(isPlaying ? "Pause" : revealDay >= Snow.X_DOMAIN[1] ? "Replay" : "Play");
  }

  function stop() {
    if (playTimer) playTimer.stop();
    playTimer = null;
    setPlaying(false);
  }

  function play() {
    if (Snow.prefersReducedMotion()) {
      update(Snow.X_DOMAIN[1]);
      setPlaying(false);
      return;
    }
    if (revealDay >= Snow.X_DOMAIN[1]) revealDay = Snow.X_DOMAIN[0];
    const startDay = revealDay;
    const span = Snow.X_DOMAIN[1] - startDay;
    const runTime = PLAY_DURATION * (span / (Snow.X_DOMAIN[1] - Snow.X_DOMAIN[0]));
    setPlaying(true);
    playTimer = d3.timer(elapsed => {
      const progress = Math.min(1, elapsed / runTime);
      update(startDay + span * progress);
      if (progress >= 1) stop();
    });
  }

  playButton.on("click", () => (playTimer ? stop() : play()));
  scrubber.on("input", event => {
    stop();
    update(+event.target.value);
  });

  Snow.ready.then(loaded => {
    data = loaded;
    winter = data.byYear.get(PRIMER_YEAR);
    if (!winter) return;
    render();
    Snow.onWidthChange(render);

    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && !hasAutoPlayed) {
        hasAutoPlayed = true;
        play();
        observer.disconnect();
      }
    }, { threshold: 0.6 });
    observer.observe(container);
  });
})();
