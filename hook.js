// Opening: drag between April 1, 2015 and April 1, 2023.

(() => {
  const hookElement = document.querySelector("#hook-compare");
  const hookSlider = makeCompare(hookElement);

  function hintSweep() {
    if (Snow.prefersReducedMotion()) return;
    const stops = [50, 28, 72, 50];
    const stepDuration = 650;
    const start = performance.now() + 700;
    const timer = d3.timer(() => {
      const elapsed = performance.now() - start;
      if (elapsed < 0) return;
      if (hookSlider.wasTouched()) { timer.stop(); return; }
      const segment = Math.min(stops.length - 2, Math.floor(elapsed / stepDuration));
      const progress = d3.easeCubicInOut(Math.min(1, (elapsed - segment * stepDuration) / stepDuration));
      hookSlider.setPosition(stops[segment] + (stops[segment + 1] - stops[segment]) * progress);
      if (elapsed >= stepDuration * (stops.length - 1)) timer.stop();
    });
  }

  Snow.ready.then(data => {
    for (const year of [2015, 2023]) {
      const winter = data.byYear.get(year);
      if (!winter || !winter.april1) continue;
      d3.select(`#hook-value-${year}`).text(Snow.percent(winter.april1.pct));
      d3.select(`#hook-tag-${year}`).text(`${Snow.percent(winter.april1.pct)} snow-covered`);
    }
  });

  const observer = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting) {
      hintSweep();
      observer.disconnect();
    }
  }, { threshold: 0.5 });
  observer.observe(hookElement);
})();
