// Level 2: three rounds. See a winter up to mid-March, guess the spring, then reveal.

(() => {
  const VISIBLE_END_DAY = 166;
  const GUESS_MAX = 80;
  const container = document.querySelector("#game-chart");
  const promptElement = d3.select("#round-prompt");
  const controls = d3.select("#game-controls");
  const resultElement = d3.select("#round-result");
  const tabs = d3.select("#round-tabs");
  const scoreboard = d3.select("#scoreboard");

  let data = null;
  let chart = null;
  let rounds = [];
  let roundIndex = 0;
  let furthestRound = 0;
  let justRevealed = false;
  const roundStates = [];

  function buildRounds() {
    const total = data.winters.length;
    const winter2022 = data.byYear.get(2022);
    const winter2015 = data.byYear.get(2015);
    const winter2018 = data.byYear.get(2018);
    const winter2017 = data.byYear.get(2017);
    const monthName = d3.timeFormat("%B");

    rounds = [
      {
        kind: "guess",
        years: [2022],
        prompt: () => `This winter hit ${Snow.percent(winter2022.peak.pct)} in ${monthName(winter2022.peak.date)}, the ${Snow.ordinal(winter2022.peakRank)} peak in ${total} winters. How much snow is left in spring?`,
        insight: () => `It melted fast. By June 1, only ${Snow.percent(winter2022.june1.pct)} of the Sierra was still white.`
      },
      {
        kind: "pick",
        years: [2015, 2018],
        prompt: () => `Winter A peaked at ${Snow.percent(winter2015.peak.pct)}. Winter B peaked at ${Snow.percent(winter2018.peak.pct)}. Which one keeps more snow into spring?`,
        insight: () => {
          const ratio = Math.round(winter2018.spring / winter2015.spring);
          return `Winter A was 2015, the drought year from the opening map. Winter B was 2018. Their peaks were close, but 2018 kept about ${ratio} times as much snow in spring.`;
        }
      },
      {
        kind: "guess",
        years: [2017],
        prompt: () => `This winter topped out at ${Snow.percent(winter2017.peak.pct)}, lower than most (${Snow.rankSuffix(winter2017.peakRank)} of ${total}). How much snow is left in spring?`,
        insight: () => {
          const ratio = Math.round(winter2017.june1.pct / winter2022.june1.pct);
          return `The snow hung on. On June 1, ${Snow.percent(winter2017.june1.pct)} of the Sierra was still white, about ${ratio} times as much as 2022 on the same day.`;
        }
      }
    ];
    for (let index = 0; index < rounds.length; index += 1) {
      roundStates.push({ guess: null, pick: null, revealed: false });
    }
  }

  function currentRound() {
    return rounds[roundIndex];
  }

  function currentState() {
    return roundStates[roundIndex];
  }

  function lineColor(year, revealed) {
    return revealed ? Snow.colorForYear(year, Snow.FEATURED_COLOR) : Snow.MYSTERY_COLOR;
  }

  function mysteryName(index) {
    return index === 0 ? "A" : "B";
  }

  function render() {
    container.innerHTML = "";
    const round = currentRound();
    const state = currentState();
    chart = Snow.buildSeasonChart(container, {
      label: state.revealed
        ? `Snow cover through the ${round.years.join(" and ")} winter, fully revealed`
        : "Snow cover through a mystery winter, shown up to mid-March",
      aspectRatio: 0.5
    });
    const { svg, root, x, y, line, innerWidth, innerHeight, margin } = chart;
    const springLeft = x(Snow.SPRING_START_DAY);
    const springRight = x(Snow.SPRING_END_DAY);
    const hiddenLeft = x(VISIBLE_END_DAY) + 4;

    const defs = root.append("defs");
    defs.append("clipPath").attr("id", "game-clip")
      .append("rect").attr("class", "clip-rect")
      .attr("x", -10).attr("y", -20).attr("height", innerHeight + 40)
      .attr("width", state.revealed ? innerWidth + 30 : hiddenLeft + 10);
    const hatch = defs.append("pattern").attr("id", "hatch")
      .attr("width", 10).attr("height", 10).attr("patternUnits", "userSpaceOnUse")
      .attr("patternTransform", "rotate(45)");
    hatch.append("rect").attr("width", 10).attr("height", 10).attr("class", "hatch-bg");
    hatch.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 10).attr("class", "hatch-line");

    if (state.revealed) {
      const averageGroup = root.append("g").attr("class", justRevealed ? "pop-in" : "");
      averageGroup.append("line").attr("class", "average-line")
        .attr("x1", springLeft).attr("x2", springRight)
        .attr("y1", y(data.springAverage)).attr("y2", y(data.springAverage));
      averageGroup.append("text").attr("class", "annotation muted left-label")
        .attr("x", springLeft - 6).attr("y", y(data.springAverage)).attr("dy", "0.35em").attr("text-anchor", "end")
        .text(`avg ${Snow.percent(data.springAverage)}`);
    }

    round.years.forEach((year, index) => {
      const winter = data.byYear.get(year);
      root.append("path").attr("class", "year-line featured-line")
        .attr("clip-path", "url(#game-clip)")
        .attr("stroke", lineColor(year, state.revealed))
        .attr("stroke-dasharray", index === 1 ? "8 6" : null)
        .attr("d", line(winter.points));

      root.append("circle").attr("class", "ring")
        .attr("cx", x(winter.peak.day)).attr("cy", y(winter.peak.pct)).attr("r", 8);
      root.append("text").attr("class", "annotation")
        .attr("x", x(winter.peak.day)).attr("y", y(winter.peak.pct) - 14).attr("text-anchor", "middle")
        .text(`peak ${Snow.percent(winter.peak.pct)}`);

      if (state.revealed) {
        const lastPoint = winter.points[winter.points.length - 1];
        root.append("text").attr("class", "end-label")
          .attr("x", x(lastPoint.day) + 8).attr("y", y(lastPoint.pct) - index * 16).attr("dy", "0.35em")
          .text(year);
        const springGroup = root.append("g").attr("class", justRevealed ? "pop-in delayed" : "");
        springGroup.append("line").attr("class", "spring-mark")
          .attr("stroke", Snow.colorForYear(year, Snow.FEATURED_COLOR))
          .attr("stroke-dasharray", index === 1 ? "8 6" : null)
          .attr("x1", springLeft).attr("x2", springRight)
          .attr("y1", y(winter.spring)).attr("y2", y(winter.spring));
        springGroup.append("text").attr("class", "annotation strong right-label")
          .attr("x", springRight + 8).attr("y", y(winter.spring)).attr("dy", "0.35em")
          .text(`${round.kind === "pick" ? year + ": " : ""}${Snow.percent(winter.spring)}`);
      } else if (round.kind === "pick") {
        const lastVisible = Snow.pointOnOrBefore(winter.points, VISIBLE_END_DAY);
        root.append("text").attr("class", "end-label mystery-label")
          .attr("x", x(lastVisible.day) - 10).attr("y", y(lastVisible.pct) + (index === 0 ? -14 : 18))
          .attr("text-anchor", "end")
          .text(mysteryName(index));
      }
    });

    if (!state.revealed) {
      const curtain = root.append("g").attr("class", "curtain");
      curtain.append("rect")
        .attr("x", hiddenLeft).attr("y", 0)
        .attr("width", innerWidth + margin.right - hiddenLeft - 4).attr("height", innerHeight)
        .attr("fill", "url(#hatch)");
      curtain.append("text").attr("class", "curtain-mark")
        .attr("x", (hiddenLeft + innerWidth) / 2).attr("y", innerHeight / 2 - 10)
        .attr("text-anchor", "middle").text("?");
      curtain.append("text").attr("class", "curtain-note")
        .attr("x", (hiddenLeft + innerWidth) / 2).attr("y", innerHeight / 2 + 26)
        .attr("text-anchor", "middle")
        .text(round.kind === "guess" ? (chart.narrow ? "Drag to guess" : "Drag up or down to guess") : "Hidden until you pick");
    }

    if (round.kind === "guess") {
      const guessGroup = root.append("g").attr("class", "guess-mark").attr("display", state.guess === null ? "none" : null);
      guessGroup.append("line").attr("class", "guess-line").attr("x1", springLeft).attr("x2", springRight);
      guessGroup.append("circle").attr("class", "guess-handle").attr("r", 9).attr("cx", (springLeft + springRight) / 2);
      guessGroup.append("text").attr("class", "annotation strong guess-text left-label").attr("x", springLeft - 8).attr("text-anchor", "end").attr("dy", "0.35em");
      updateGuessMark();

      if (!state.revealed) {
        const zone = d3.select(container).append("div").attr("class", "guess-zone")
          .attr("aria-hidden", "true")
          .style("left", `${margin.left + hiddenLeft}px`)
          .style("top", `${margin.top}px`)
          .style("width", `${innerWidth - hiddenLeft}px`)
          .style("height", `${innerHeight}px`);
        const valueFromEvent = event => {
          const rect = zone.node().getBoundingClientRect();
          return y.invert(event.clientY - rect.top);
        };
        zone.on("pointerdown", event => {
          zone.node().setPointerCapture(event.pointerId);
          zone.classed("dragging", true);
          setGuess(valueFromEvent(event));
        })
          .on("pointermove", event => { if (zone.classed("dragging")) setGuess(valueFromEvent(event)); })
          .on("pointerup pointercancel", () => zone.classed("dragging", false));
      }
    }

    if (state.revealed) {
      Snow.spreadLabels(root.selectAll(".left-label"), 16);
      Snow.spreadLabels(root.selectAll(".right-label"), 16);
    }

    svg.on("pointermove", event => {
      if (!state.revealed) return;
      const [pointerX] = d3.pointer(event, root.node());
      const day = x.invert(pointerX);
      const rows = round.years.map(year => {
        const winter = data.byYear.get(year);
        const nearest = d3.least(winter.points, point => Math.abs(point.day - day));
        return { year, point: nearest };
      });
      Snow.showTooltip(event, `<div class="tt-date">${Snow.formatShortDate(rows[0].point.date)}</div>` +
        rows.map(row => `<div class="tt-row"><span><i class="dot" style="background:${Snow.colorForYear(row.year, Snow.FEATURED_COLOR)}"></i>${row.year}</span><b>${Snow.percent(row.point.pct)}</b></div>`).join(""));
    }).on("pointerleave", Snow.hideTooltip);

    justRevealed = false;
  }

  function updateGuessMark() {
    const state = currentState();
    if (!chart || state.guess === null) return;
    const group = chart.root.select(".guess-mark").attr("display", null);
    const guessY = chart.y(state.guess);
    group.select(".guess-line").attr("y1", guessY).attr("y2", guessY);
    group.select(".guess-handle").attr("cy", guessY);
    group.select(".guess-text").attr("y", guessY).text(`You: ${state.guess}%`);
  }

  function setGuess(value) {
    const state = currentState();
    if (state.revealed) return;
    state.guess = Math.round(Math.max(0, Math.min(GUESS_MAX, value)));
    updateGuessMark();
    controls.select("input").property("value", state.guess);
    controls.select("output").text(`${state.guess}%`);
    controls.select(".lock-button").property("disabled", false);
  }

  function renderControls() {
    controls.html("");
    const round = currentRound();
    const state = currentState();

    if (!state.revealed && round.kind === "guess") {
      const sliderLabel = controls.append("label").attr("class", "guess-slider");
      sliderLabel.append("span").text("Your guess for spring");
      sliderLabel.append("input")
        .attr("type", "range").attr("min", 0).attr("max", GUESS_MAX).attr("step", 1)
        .property("value", state.guess === null ? 30 : state.guess)
        .attr("aria-label", "Your guess for average spring snow cover, in percent")
        .on("input", event => setGuess(+event.target.value));
      sliderLabel.append("output").text(state.guess === null ? "?" : `${state.guess}%`);
      controls.append("button").attr("type", "button").attr("class", "primary lock-button")
        .property("disabled", state.guess === null)
        .text("Lock it in")
        .on("click", reveal);
      return;
    }

    if (!state.revealed && round.kind === "pick") {
      const group = controls.append("div").attr("class", "pick-group").attr("role", "group").attr("aria-label", "Pick a winter");
      ["A", "B"].forEach((name, index) => {
        group.append("button").attr("type", "button").attr("class", "primary pick-button")
          .html(`<svg width="28" height="10" aria-hidden="true"><line x1="0" x2="28" y1="5" y2="5" stroke="currentColor" stroke-width="3" ${index === 1 ? 'stroke-dasharray="6 4"' : ""}/></svg> Winter ${name}`)
          .on("click", () => {
            state.pick = name;
            reveal();
          });
      });
      return;
    }

    if (roundIndex < rounds.length - 1) {
      controls.append("button").attr("type", "button").attr("class", "primary")
        .html("Next round <span aria-hidden=\"true\">→</span>")
        .on("click", () => goToRound(roundIndex + 1));
    } else {
      controls.append("a").attr("class", "primary button-link").attr("href", "#board")
        .html("See all twelve winters <span aria-hidden=\"true\">↓</span>");
    }
  }

  function pickWasRight(round, state) {
    const springs = round.years.map(year => data.byYear.get(year).spring);
    const winnerName = springs[0] >= springs[1] ? "A" : "B";
    return state.pick === winnerName;
  }

  function comparisonWord(value) {
    if (value < data.springAverage - 2) return "below";
    if (value > data.springAverage + 2) return "above";
    return "close to";
  }

  function renderResult() {
    const round = currentRound();
    const state = currentState();
    resultElement.html("");
    if (!state.revealed) return;

    if (round.kind === "guess") {
      const winter = data.byYear.get(round.years[0]);
      const miss = Math.round(Math.abs(state.guess - winter.spring));
      const verdict = miss <= 5 ? "Sharp call." : miss <= 12 ? "Close." : "Not quite.";
      resultElement.append("p").attr("class", "verdict").text(verdict);
      resultElement.append("p").text(`That was ${winter.year}. You guessed ${state.guess}%. Its spring averaged ${Snow.percent(winter.spring)}, ${comparisonWord(winter.spring)} the 12-winter average of ${Snow.percent(data.springAverage)}. You were off by ${miss} points.`);
    } else {
      resultElement.append("p").attr("class", "verdict").text(pickWasRight(round, state) ? "You got it." : "Not this time.");
    }
    resultElement.append("p").attr("class", "insight").text(round.insight());

    if (roundStates.every(item => item.revealed)) {
      const misses = rounds.map((item, index) => {
        if (item.kind !== "guess") return null;
        return Math.abs(roundStates[index].guess - data.byYear.get(item.years[0]).spring);
      }).filter(value => value !== null);
      const pickIndex = rounds.findIndex(item => item.kind === "pick");
      const pickText = pickWasRight(rounds[pickIndex], roundStates[pickIndex]) ? "picked the right winter" : "picked the wrong winter";
      resultElement.append("p").attr("class", "summary")
        .text(`Final score: you ${pickText} and missed your two guesses by ${Math.round(d3.mean(misses))} points on average. Knowing the peak gave you only a weak clue about spring.`);
    }
  }

  function renderTabs() {
    tabs.selectAll("li").data(rounds).join("li").each(function (round, index) {
      const item = d3.select(this);
      item.html("");
      item.append("button").attr("type", "button")
        .attr("class", "round-tab")
        .classed("active", index === roundIndex)
        .classed("done", roundStates[index].revealed)
        .attr("aria-current", index === roundIndex ? "step" : null)
        .property("disabled", index > furthestRound)
        .text(`Round ${index + 1}`)
        .on("click", () => goToRound(index));
    });

    scoreboard.html("");
    rounds.forEach((round, index) => {
      const state = roundStates[index];
      let text = "?";
      if (state.revealed && round.kind === "guess") {
        text = `off by ${Math.round(Math.abs(state.guess - data.byYear.get(round.years[0]).spring))}`;
      } else if (state.revealed) {
        text = pickWasRight(round, state) ? "right" : "wrong";
      }
      scoreboard.append("span").attr("class", "score-chip").classed("filled", state.revealed).text(`R${index + 1}: ${text}`);
    });
  }

  function renderAll() {
    promptElement.text(currentRound().prompt());
    render();
    renderControls();
    renderResult();
    renderTabs();
  }

  function goToRound(index) {
    roundIndex = index;
    furthestRound = Math.max(furthestRound, index);
    Snow.hideTooltip();
    renderAll();
    const panel = document.querySelector(".game-panel");
    if (panel.getBoundingClientRect().top < 0) {
      panel.scrollIntoView({ behavior: Snow.prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    }
  }

  function reveal() {
    const round = currentRound();
    const state = currentState();
    if (state.revealed) return;
    state.revealed = true;
    if (round.kind === "guess") {
      Snow.guesses.set(round.years[0], state.guess);
      Snow.events.call("guess");
    }
    controls.html("");

    const { root, innerWidth } = chart;
    const revealTime = Snow.duration(1600);
    const curtainDone = root.select(".curtain").transition().duration(Snow.duration(500))
      .style("opacity", 0).end().catch(() => {});
    const lineDone = root.select(".clip-rect").transition().delay(Snow.duration(200)).duration(revealTime)
      .ease(d3.easeCubicInOut).attr("width", innerWidth + 30).end().catch(() => {});
    root.selectAll(".year-line").transition().delay(revealTime).duration(Snow.duration(400))
      .attr("stroke", (unused, index) => Snow.colorForYear(round.years[index], Snow.FEATURED_COLOR));
    root.selectAll(".mystery-label").transition().duration(Snow.duration(300)).style("opacity", 0);

    Promise.all([curtainDone, lineDone]).then(() => {
      setTimeout(() => {
        justRevealed = true;
        renderAll();
      }, Snow.duration(450));
    });
  }

  Snow.ready.then(loaded => {
    data = loaded;
    buildRounds();
    renderAll();
    Snow.onWidthChange(render);
  });
})();
