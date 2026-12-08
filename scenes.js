// Scene changes: background shifts, the level nav, fade-in reveals, takeaway numbers, and the video embed.

(() => {
  const scenes = document.querySelectorAll("[data-scene]:not(body)");
  const navLinks = d3.selectAll(".level-nav a");

  const sceneObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const name = entry.target.dataset.scene;
      document.body.dataset.scene = name;
      navLinks.classed("active", function () { return this.dataset.target === name; })
        .attr("aria-current", function () { return this.dataset.target === name ? "true" : null; });
    }
  }, { rootMargin: "-45% 0px -45% 0px" });
  scenes.forEach(scene => sceneObserver.observe(scene));

  const revealObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      }
    }
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach(element => revealObserver.observe(element));

  Snow.ready.then(data => {
    const [lowPeak, highPeak] = data.peakExtent;
    const [lowSpring, highSpring] = data.springExtent;
    d3.select("#stat-peak").text(`${Math.round(lowPeak)} to ${Math.round(highPeak)}%`);
    d3.select("#stat-spring").text(`${Math.round(lowSpring)} to ${Math.round(highSpring)}%`);
    d3.select("#stat-average").text(Snow.percent(data.springAverage));
  });

  const videoFrame = document.querySelector("#video-frame");
  const videoId = videoFrame.dataset.youtubeId.trim();
  if (videoId) {
    const iframe = document.createElement("iframe");
    iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`;
    iframe.title = "Demo video: The Golden State Turned White";
    iframe.loading = "lazy";
    iframe.allow = "accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen";
    iframe.allowFullscreen = true;
    videoFrame.appendChild(iframe);
  } else {
    videoFrame.classList.add("empty");
    videoFrame.textContent = "Video coming soon.";
  }
})();
