const palette = [
  { color: "#ff786b", light: "#ffb29c", shade: "#cf4c59" },
  { color: "#f6d85b", light: "#fff0a1", shade: "#d8aa3f" },
  { color: "#66b8f5", light: "#b0dcff", shade: "#497ed2" },
];
const colors = Array.from({ length: 5 }, (_, index) => palette[index % palette.length]);

const grid = document.querySelector("#sphere-grid");
const shuffleButton = document.querySelector(".brand-lockup");
const spheres = [];

function getColorShuffle() {
  const shuffled = [];
  const remaining = [...colors];

  function assignColor(index) {
    if (index === colors.length) {
      return true;
    }

    const candidates = remaining
      .map((paletteColor, remainingIndex) => ({ paletteColor, remainingIndex }))
      .filter(({ paletteColor }) => paletteColor.color !== colors[index].color);

    for (let candidateIndex = candidates.length - 1; candidateIndex > 0; candidateIndex -= 1) {
      const swapIndex = Math.floor(Math.random() * (candidateIndex + 1));
      [candidates[candidateIndex], candidates[swapIndex]] = [candidates[swapIndex], candidates[candidateIndex]];
    }

    for (const { paletteColor, remainingIndex } of candidates) {
      shuffled[index] = paletteColor;
      remaining.splice(remainingIndex, 1);
      if (assignColor(index + 1)) {
        return true;
      }
      remaining.splice(remainingIndex, 0, paletteColor);
    }

    return false;
  }

  if (!assignColor(0)) {
    throw new Error("Unable to shuffle candy colors without repeating a sphere's previous color.");
  }

  return shuffled;
}

for (const [index, { color, light, shade }] of colors.entries()) {
  const cell = document.createElement("div");
  cell.className = "sphere-cell";

  const sphere = document.createElement("div");
  sphere.className = "sphere";
  sphere.setAttribute("aria-hidden", "true");
  sphere.style.setProperty("--color", color);
  sphere.style.setProperty("--light", light);
  sphere.style.setProperty("--shade", shade);
  sphere.style.setProperty("--glow", `${color}38`);
  sphere.style.setProperty("--phase-delay", `${index}s`);
  sphere.addEventListener("animationend", (event) => {
    if (event.animationName !== "color-swirl") {
      return;
    }

    for (const property of ["color", "light", "shade", "glow"]) {
      sphere.style.setProperty(`--${property}`, sphere.style.getPropertyValue(`--swirl-${property}`));
    }
    sphere.classList.remove("is-shuffling");
  });
  cell.append(sphere);
  grid.append(cell);
  spheres.push(sphere);
}

shuffleButton.addEventListener("click", () => {
  const nextColors = getColorShuffle();
  colors.splice(0, colors.length, ...nextColors);
  for (const [index, { color, light, shade }] of colors.entries()) {
    const sphere = spheres[index];
    sphere.style.setProperty("--swirl-color", color);
    sphere.style.setProperty("--swirl-light", light);
    sphere.style.setProperty("--swirl-shade", shade);
    sphere.style.setProperty("--swirl-glow", `${color}38`);
    sphere.style.setProperty("--swirl-delay", `${Math.abs(index - (spheres.length - 1) / 2) * 100}ms`);
    sphere.classList.remove("is-shuffling");
    void sphere.offsetWidth;
    sphere.classList.add("is-shuffling");
  }
});