const globe = document.querySelector("#globe");
const palette = ["#ff786b", "#f6d85b", "#66b8f5"];
const dotCount = 1000;
const runeDotCount = Math.floor(dotCount / 4);
const runeDotStride = Math.ceil(dotCount / runeDotCount);
const goldenAngle = Math.PI * (3 - Math.sqrt(5));
const dots = [];
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
let expansion = 0;
let targetExpansion = 0;
let shapeProgress = 1;
let runeActive = false;
let spinAngle = 0;
let lastFrameTime = null;
let spinDirection = 1;
let spinRemaining = 0;

function isInsideGlobe(event) {
  const bounds = globe.getBoundingClientRect();
  const centerX = bounds.left + bounds.width / 2;
  const centerY = bounds.top + bounds.height / 2;
  const x = event.clientX - centerX;
  const y = event.clientY - centerY;
  return x ** 2 + y ** 2 <= (bounds.width * 0.48) ** 2;
}

globe.addEventListener("pointermove", (event) => {
  const bounds = globe.getBoundingClientRect();
  pointer.targetX = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
  pointer.targetY = ((event.clientY - bounds.top) / bounds.height) * 2 - 1;
  const isNearCenter = pointer.targetX ** 2 + pointer.targetY ** 2 <= 0.76 ** 2;
  targetExpansion = isNearCenter ? 0.1 : 0;
  globe.classList.toggle("is-expanded", isNearCenter);
  if (reduceMotion) {
    pointer.x = pointer.targetX;
    pointer.y = pointer.targetY;
    render(0);
  }
});

globe.addEventListener("pointerleave", () => {
  pointer.targetX = 0;
  pointer.targetY = 0;
  targetExpansion = 0;
  globe.classList.remove("is-expanded");
  if (reduceMotion) {
    pointer.x = 0;
    pointer.y = 0;
    expansion = 0;
    render(0);
  }
});

function createRandomSphereCoordinates(count = dotCount) {
  return Array.from({ length: count }, () => {
    const y = Math.random() * 2 - 1;
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.sqrt(1 - y * y);
    return { x: Math.cos(angle) * radius, y, z: Math.sin(angle) * radius };
  });
}

function createQuadraticStroke(start, control, end, steps = 14) {
  return Array.from({ length: steps }, (_, index) => {
    const progress = index / (steps - 1);
    const inverse = 1 - progress;
    return {
      x: inverse ** 2 * start.x + 2 * inverse * progress * control.x + progress ** 2 * end.x,
      y: inverse ** 2 * start.y + 2 * inverse * progress * control.y + progress ** 2 * end.y,
      z: inverse ** 2 * start.z + 2 * inverse * progress * control.z + progress ** 2 * end.z,
    };
  });
}

function createWavyStroke(start, end, amplitude, turns) {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const length = Math.hypot(deltaX, deltaY);
  const perpendicularX = -deltaY / length;
  const perpendicularY = deltaX / length;

  return Array.from({ length: 18 }, (_, index) => {
    const progress = index / 17;
    const wave = Math.sin(progress * turns * Math.PI * 2) * amplitude;
    return {
      x: start.x + deltaX * progress + perpendicularX * wave,
      y: start.y + deltaY * progress + perpendicularY * wave,
      z: start.z + (end.z - start.z) * progress,
    };
  });
}

function createLoopStroke(centerX, centerY, radiusX, radiusY, startAngle) {
  return Array.from({ length: 22 }, (_, index) => {
    const angle = startAngle + (index / 21) * Math.PI * 2;
    return {
      x: centerX + Math.cos(angle) * radiusX,
      y: centerY + Math.sin(angle) * radiusY,
      z: Math.sin(angle * 2) * 0.025,
    };
  });
}

function createPolygonStroke(centerX, centerY, radiusX, radiusY, sides, rotation) {
  const polygon = Array.from({ length: sides }, (_, index) => {
    const angle = rotation + (index / sides) * Math.PI * 2;
    const radiusVariation = 0.94 + Math.random() * 0.12;
    return {
      x: centerX + Math.cos(angle) * radiusX * radiusVariation,
      y: centerY + Math.sin(angle) * radiusY * radiusVariation,
      z: (Math.random() - 0.5) * 0.04,
    };
  });
  polygon.push({ ...polygon[0] });
  return polygon;
}

function createRuneCoordinates() {
  const spineCount = 5 + Math.floor(Math.random() * 3);
  const spine = Array.from({ length: spineCount }, (_, index) => ({
    x: (Math.random() - 0.5) * (index === 0 || index === spineCount - 1 ? 0.24 : 0.76),
    y: -0.78 + (index / (spineCount - 1)) * 1.56,
    z: (Math.random() - 0.5) * 0.08,
  }));
  const strokes = [spine];
  const branchCount = 2 + Math.floor(Math.random() * 3);

  for (let index = 0; index < branchCount; index += 1) {
    const anchorIndex = 1 + Math.floor(Math.random() * (spineCount - 2));
    const anchor = spine[anchorIndex];
    const direction = Math.random() < 0.5 ? -1 : 1;
    const reach = 0.3 + Math.random() * 0.38;
    const rise = (Math.random() - 0.5) * 0.48;
    const start = { x: anchor.x, y: anchor.y, z: anchor.z };
    const end = {
      x: anchor.x + direction * reach,
      y: anchor.y + rise,
      z: anchor.z + (Math.random() - 0.5) * 0.12,
    };
    const branchType = Math.random();

    if (branchType < 0.25) {
      strokes.push([start, end]);
    } else if (branchType < 0.5) {
      const shoulderY = anchor.y + rise;
      strokes.push([
        { x: anchor.x - direction * reach * 0.55, y: shoulderY, z: anchor.z },
        { x: anchor.x, y: anchor.y, z: anchor.z + (Math.random() - 0.5) * 0.12 },
        { x: anchor.x + direction * reach * 0.55, y: shoulderY, z: anchor.z },
      ]);
    } else if (branchType < 0.75) {
      strokes.push(
        createQuadraticStroke(start, {
          x: anchor.x + direction * reach * (0.35 + Math.random() * 0.3),
          y: anchor.y + rise + (Math.random() - 0.5) * 0.55,
          z: (start.z + end.z) / 2,
        }, end),
      );
    } else {
      strokes.push(createWavyStroke(start, end, 0.05 + Math.random() * 0.07, 1 + Math.floor(Math.random() * 2)));
    }
  }

  if (Math.random() < 0.5) {
    const centerY = (Math.random() - 0.5) * 0.72;
    const size = 0.16 + Math.random() * 0.2;
    strokes.push([
      { x: -size, y: centerY, z: 0 },
      { x: 0, y: centerY + size, z: 0.04 },
      { x: size, y: centerY, z: 0 },
      { x: 0, y: centerY - size, z: -0.04 },
      { x: -size, y: centerY, z: 0 },
    ]);
  }

  const motifCount = 1 + Math.floor(Math.random() * 2);
  for (let index = 0; index < motifCount; index += 1) {
    const centerX = (Math.random() - 0.5) * 0.48;
    const centerY = (Math.random() - 0.5) * 0.84;
    const size = 0.12 + Math.random() * 0.12;
    const startAngle = Math.random() * Math.PI * 2;

    if (Math.random() < 0.55) {
      strokes.push(createLoopStroke(centerX, centerY, size, size * (0.65 + Math.random() * 0.7), startAngle));
    } else {
      const turns = 1.2 + Math.random() * 1.2;
      strokes.push(
        Array.from({ length: 28 }, (_, pointIndex) => {
          const progress = pointIndex / 27;
          const radius = size * (0.08 + progress * 0.92);
          const angle = startAngle + progress * turns * Math.PI * 2;
          return {
            x: centerX + Math.cos(angle) * radius,
            y: centerY + Math.sin(angle) * radius,
            z: (progress - 0.5) * 0.08,
          };
        }),
      );
    }
  }

  const polygonCount = 1 + Math.floor(Math.random() * 2);
  const polygonSides = [3, 3, 4, 4, 4, 5];
  for (let index = 0; index < polygonCount; index += 1) {
    const sides = polygonSides[Math.floor(Math.random() * polygonSides.length)];
    const radius = 0.14 + Math.random() * 0.1;
    strokes.push(
      createPolygonStroke(
        (Math.random() - 0.5) * 0.56,
        (Math.random() - 0.5) * 0.88,
        radius * (0.8 + Math.random() * 0.4),
        radius * (0.8 + Math.random() * 0.4),
        sides,
        Math.random() * Math.PI * 2,
      ),
    );
  }

  const segments = [];
  let totalLength = 0;
  for (const stroke of strokes) {
    for (let index = 1; index < stroke.length; index += 1) {
      const start = stroke[index - 1];
      const end = stroke[index];
      const length = Math.hypot(end.x - start.x, end.y - start.y, end.z - start.z);
      segments.push({ start, end, length });
      totalLength += length;
    }
  }

  const angle = Math.random() * Math.PI * 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const coordinates = [];
  const spacing = totalLength / runeDotCount;

  for (let index = 0; index < runeDotCount; index += 1) {
    let distance = (index + 0.5 + (Math.random() - 0.5) * 0.3) * spacing;
    let segment = segments[segments.length - 1];
    for (const candidate of segments) {
      if (distance <= candidate.length) {
        segment = candidate;
        break;
      }
      distance -= candidate.length;
    }

    const progress = segment.length === 0 ? 0 : distance / segment.length;
    const x = segment.start.x + (segment.end.x - segment.start.x) * progress;
    const y = segment.start.y + (segment.end.y - segment.start.y) * progress;
    const z = segment.start.z + (segment.end.z - segment.start.z) * progress;
    const jitter = 0.008 + Math.random() * 0.012;
    const jitteredX = x + (Math.random() - 0.5) * jitter;
    const jitteredY = y + (Math.random() - 0.5) * jitter;

    coordinates.push({
      x: jitteredX * cos - jitteredY * sin,
      y: jitteredX * sin + jitteredY * cos,
      z: z + (Math.random() - 0.5) * (0.01 + Math.random() * 0.015),
    });
  }

  const allCoordinates = createRandomSphereCoordinates();
  for (const [index, coordinate] of coordinates.entries()) {
    allCoordinates[index * runeDotStride] = coordinate;
  }
  return allCoordinates;
}

function toggleShape() {
  runeActive = !runeActive;
  const targets = runeActive ? createRuneCoordinates() : createRandomSphereCoordinates();

  for (const [index, dot] of dots.entries()) {
    dot.fromX += (dot.targetX - dot.fromX) * shapeProgress;
    dot.fromY += (dot.targetY - dot.fromY) * shapeProgress;
    dot.fromZ += (dot.targetZ - dot.fromZ) * shapeProgress;
    dot.targetX = targets[index].x;
    dot.targetY = targets[index].y;
    dot.targetZ = targets[index].z;
  }

  shapeProgress = 0;
  globe.classList.toggle("is-rune", runeActive);
  globe.setAttribute("aria-pressed", String(runeActive));
  globe.setAttribute(
    "aria-label",
    runeActive ? "Reset the randomized rune into a new globe" : "Transform the rotating globe into a randomized rune",
  );

  if (reduceMotion) {
    shapeProgress = 1;
    for (const dot of dots) {
      dot.fromX = dot.targetX;
      dot.fromY = dot.targetY;
      dot.fromZ = dot.targetZ;
    }
    render(0);
  }
}

globe.addEventListener("click", (event) => {
  if (isInsideGlobe(event)) {
    toggleShape();
  }
});

globe.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    toggleShape();
  }
});

window.addEventListener("click", (event) => {
  if (reduceMotion) {
    return;
  }

  if (isInsideGlobe(event)) {
    return;
  }

  const bounds = globe.getBoundingClientRect();
  const centerX = bounds.left + bounds.width / 2;
  const centerY = bounds.top + bounds.height / 2;
  const clickX = event.clientX - centerX;
  const clickY = event.clientY - centerY;
  const clickAngle = (Math.atan2(clickY, clickX) + 2 * Math.PI) % (2 * Math.PI);
  spinDirection = event.clientX >= centerX ? 1 : -1;
  spinRemaining = 2 * Math.PI + clickAngle;
});

for (let index = 0; index < dotCount; index += 1) {
  const y = 1 - (index / (dotCount - 1)) * 2;
  const radius = Math.sqrt(1 - y * y);
  const angle = goldenAngle * index;
  const dot = document.createElement("span");
  dot.className = "globe-dot";
  dot.style.backgroundColor = palette[Math.min(2, Math.floor((1 - y) * 1.5))];
  dot.style.color = dot.style.backgroundColor;
  globe.append(dot);
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  dots.push({
    element: dot,
    fromX: x,
    fromY: y,
    fromZ: z,
    targetX: x,
    targetY: y,
    targetZ: z,
    isRuneDot: index % runeDotStride === 0,
  });
}

const exportButton = document.querySelector("#export-png");
const exportStatus = document.querySelector("#export-status");

exportButton.addEventListener("click", () => {
  const exportScale = 3;
  const globeTransform = getComputedStyle(globe).transform;
  const globeScale = globeTransform === "none" ? 1 : new DOMMatrixReadOnly(globeTransform).a;
  const width = globe.clientWidth * globeScale;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * exportScale);
  canvas.height = Math.ceil(width * exportScale);
  const context = canvas.getContext("2d");

  if (!context) {
    exportStatus.textContent = "PNG export is unavailable in this browser.";
    return;
  }

  context.setTransform(exportScale, 0, 0, exportScale, 0, 0);
  const orderedDots = [...dots].sort((first, second) => Number(first.element.style.zIndex) - Number(second.element.style.zIndex));

  for (const { element } of orderedDots) {
    const styles = getComputedStyle(element);
    const opacity = Number(styles.opacity);
    if (opacity <= 0) {
      continue;
    }

    const transform = new DOMMatrixReadOnly(styles.transform);
    const dotScale = Math.hypot(transform.a, transform.b) * globeScale;
    const diameter = Number.parseFloat(styles.width) * dotScale;
    const borderWidth = Number.parseFloat(styles.borderTopWidth) * dotScale;
    const centerX = width / 2 + transform.e * globeScale;
    const centerY = width / 2 + transform.f * globeScale;
    const color = styles.backgroundColor;

    context.globalAlpha = opacity;
    context.shadowColor = color;
    context.shadowBlur = (runeActive ? 1.5 : 4) * dotScale;
    context.beginPath();
    context.arc(centerX, centerY, Math.max(0, (diameter - borderWidth) / 2), 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
    context.lineWidth = borderWidth;
    context.strokeStyle = "rgba(255, 255, 255, 0.18)";
    context.stroke();
  }

  exportButton.disabled = true;
  exportStatus.textContent = "Preparing PNG…";
  canvas.toBlob((blob) => {
    if (!blob) {
      exportStatus.textContent = "PNG export failed; try again.";
      exportButton.disabled = false;
      return;
    }

    const downloadUrl = URL.createObjectURL(blob);
    const downloadLink = document.createElement("a");
    downloadLink.href = downloadUrl;
    downloadLink.download = `no-sugar-club-${runeActive ? "rune" : "globe"}.png`;
    downloadLink.click();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    exportStatus.textContent = "PNG downloaded.";
    exportButton.disabled = false;
  }, "image/png");
});

function render(time) {
  if (lastFrameTime !== null && !reduceMotion) {
    const elapsed = time - lastFrameTime;
    if (spinRemaining > 0) {
      const step = Math.min(elapsed * 0.0011, spinRemaining);
      spinAngle += spinDirection * step;
      spinRemaining -= step;
    } else {
      spinAngle += elapsed * 0.00022;
    }
  }
  lastFrameTime = time;
  const rotation = reduceMotion || runeActive ? 0 : spinAngle;
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  pointer.x += (pointer.targetX - pointer.x) * 0.06;
  pointer.y += (pointer.targetY - pointer.y) * 0.06;
  expansion += (targetExpansion - expansion) * 0.08;
  shapeProgress += (1 - shapeProgress) * 0.055;
  if (shapeProgress > 0.999) {
    shapeProgress = 1;
  }
  const tiltX = runeActive ? 0 : pointer.y * 0.38;
  const tiltY = runeActive ? 0 : pointer.x * 0.38;
  const cosTilt = Math.cos(tiltX);
  const sinTilt = Math.sin(tiltX);
  const cosYaw = Math.cos(tiltY);
  const sinYaw = Math.sin(tiltY);
  const globeRadius = globe.clientWidth * 0.43 * (1 + expansion);

  const shapeMix = 1 - (1 - shapeProgress) ** 3;
  for (const dot of dots) {
    const { element, isRuneDot } = dot;
    const x = dot.fromX + (dot.targetX - dot.fromX) * shapeMix;
    const y = dot.fromY + (dot.targetY - dot.fromY) * shapeMix;
    const z = dot.fromZ + (dot.targetZ - dot.fromZ) * shapeMix;
    const spunX = x * cos + z * sin;
    const spunZ = -x * sin + z * cos;
    const tiltedY = y * cosTilt - spunZ * sinTilt;
    const tiltedZ = y * sinTilt + spunZ * cosTilt;
    const rotatedX = spunX * cosYaw + tiltedZ * sinYaw;
    const rotatedZ = -spunX * sinYaw + tiltedZ * cosYaw;
    const depth = (rotatedZ + 1) / 2;
    const perspective = 0.82 + depth * 0.18;
    const offsetX = rotatedX * globeRadius * perspective;
    const offsetY = tiltedY * globeRadius * perspective;

    const dotScale = runeActive ? 0.9 + depth * 0.1 : 0.68 + depth * 0.42;
    const runeVisibility = isRuneDot ? 1 : runeActive ? 1 - shapeMix : shapeMix;
    element.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0) scale(${dotScale})`;
    element.style.opacity = `${(0.2 + depth * 0.8) * runeVisibility}`;
    element.style.zIndex = String(Math.round(depth * 100));
  }

  if (!reduceMotion) {
    requestAnimationFrame(render);
  }
}

render(0);
