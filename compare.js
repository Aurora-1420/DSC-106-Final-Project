// Drag-to-compare image slider, shared by the opening maps and Lake Oroville.

function makeCompare(element) {
  const box = d3.select(element);
  const top = box.select(".compare-top");
  const handle = box.select(".compare-handle");
  let position = 50;

  function setPosition(value) {
    position = Math.max(0, Math.min(100, value));
    top.style("clip-path", `inset(0 0 0 ${position}%)`);
    handle.style("left", `${position}%`);
    box.attr("aria-valuenow", Math.round(position));
  }

  function positionFromEvent(event) {
    const rect = element.getBoundingClientRect();
    return ((event.clientX - rect.left) / rect.width) * 100;
  }

  box.on("pointerdown", event => {
    element.setPointerCapture(event.pointerId);
    box.classed("dragging", true).classed("touched", true);
    setPosition(positionFromEvent(event));
  })
    .on("pointermove", event => {
      if (box.classed("dragging")) setPosition(positionFromEvent(event));
    })
    .on("pointerup pointercancel", () => box.classed("dragging", false))
    .on("keydown", event => {
      if (event.key === "ArrowLeft") { setPosition(position - 5); box.classed("touched", true); event.preventDefault(); }
      if (event.key === "ArrowRight") { setPosition(position + 5); box.classed("touched", true); event.preventDefault(); }
      if (event.key === "Home") { setPosition(0); event.preventDefault(); }
      if (event.key === "End") { setPosition(100); event.preventDefault(); }
    });

  setPosition(50);

  return {
    setPosition,
    getPosition: () => position,
    wasTouched: () => box.classed("touched")
  };
}
