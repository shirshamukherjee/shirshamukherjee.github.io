import { duration, negativePeaks, positivePeaks } from "./autumn-waveform.js";

function animatePortrait() {
  const canvas = document.querySelector(".gesture");
  const button = document.querySelector(".motion-toggle");
  const ctx = canvas?.getContext("2d");
  if (!ctx || !button) return;

  const portrait = canvas.parentElement;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const turn = 2 * Math.PI;
  // The recording starts at the foot of the ink silhouette, then runs clockwise.
  const start = -114 * Math.PI / 180;
  const points = positivePeaks.map((peak, i) => {
    const angle = start + turn * i / positivePeaks.length;
    return { x: Math.cos(angle), y: Math.sin(angle), outer: peak / 255,
      inner: negativePeaks[i] / 255, high: 0, low: 0 };
  });
  let size = 0, pixelRatio = 1, gradient;
  let playhead = 0, focus = 0, pointerAngle = start, pull = 0, targetPull = 0;
  let tracking = false, visible = true, paused = motion.matches;
  let frame = 0, previous = null;

  function draw() {
    if (!size) return;
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, canvas.width / 2, canvas.height / 2);
    ctx.clearRect(-size, -size, 2 * size, 2 * size);
    const radius = size * .425;
    const pointerX = Math.cos(pointerAngle), pointerY = Math.sin(pointerAngle);
    const headAngle = start + playhead;
    const headX = Math.cos(headAngle), headY = Math.sin(headAngle);
    for (const p of points) {
      const nearPointer = focus * Math.max(0, p.x * pointerX + p.y * pointerY) ** 12;
      const nearHead = Math.max(0, p.x * headX + p.y * headY) ** 18;
      const center = radius + size * pull * nearPointer;
      const amplitude = size * (.032 + .018 * nearHead + .018 * nearPointer);
      p.high = center + amplitude * p.outer;
      p.low = center - amplitude * p.inner;
    }

    // Draw the positive and negative peak envelopes as the edges of one ribbon.
    ctx.beginPath();
    points.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.high * p.x, p.high * p.y);
      else ctx.lineTo(p.high * p.x, p.high * p.y);
    });
    ctx.closePath();
    for (let i = points.length - 1; i >= 0; i--) {
      const p = points[i];
      if (i === points.length - 1) ctx.moveTo(p.low * p.x, p.low * p.y);
      else ctx.lineTo(p.low * p.x, p.low * p.y);
    }
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle = gradient;
    ctx.globalAlpha = .22;
    ctx.fill("evenodd");
    ctx.globalAlpha = .76;
    ctx.lineWidth = size < 200 ? .7 : 1.05;
    ctx.stroke();

    // A tapered trail follows the actual outer peaks, including across the seam.
    const index = playhead * points.length / turn;
    const trailLength = Math.floor(points.length * .17);
    const tip = Math.floor(index);
    const pointAt = i => points[(i + points.length) % points.length];
    const a = pointAt(tip), b = pointAt(tip + 1);
    const tipRadius = a.high + (b.high - a.high) * (index - tip);
    const x = headX * tipRadius, y = headY * tipRadius;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#ffdfbf";
    for (let j = 1; j <= trailLength; j++) {
      const p = pointAt(tip - trailLength + j - 1), q = pointAt(tip - trailLength + j);
      const intensity = j / trailLength;
      ctx.globalAlpha = intensity * intensity;
      ctx.lineWidth = .75 + 1.6 * intensity;
      ctx.beginPath();
      ctx.moveTo(p.x * p.high, p.y * p.high);
      ctx.lineTo(q.x * q.high, q.y * q.high);
      if (j === trailLength) ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, size * .028);
    glow.addColorStop(0, "rgba(255,226,187,.88)");
    glow.addColorStop(.35, "rgba(255,179,120,.36)");
    glow.addColorStop(1, "rgba(255,165,112,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - size * .028, y - size * .028, size * .056, size * .056);
    ctx.beginPath();
    ctx.fillStyle = "#fff5df";
    ctx.arc(x, y, Math.max(1.5, size * .005), 0, turn);
    ctx.fill();
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    size = Math.min(bounds.width, bounds.height);
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(bounds.width * pixelRatio);
    canvas.height = Math.round(bounds.height * pixelRatio);
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, canvas.width / 2, canvas.height / 2);
    gradient = ctx.createLinearGradient(-size * .46, 0, size * .46, 0);
    gradient.addColorStop(0, "#ffab83");
    gradient.addColorStop(.46, "#ffe7c7");
    gradient.addColorStop(1, "#8ddde8");
    draw();
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (previous !== null && now - previous < 30) return;
    const dt = previous === null ? 0 : Math.min((now - previous) / 1000, .1);
    previous = now;
    const ease = 1 - Math.exp(-10 * dt);
    focus += ((tracking ? 1 : 0) - focus) * ease;
    pull += (targetPull - pull) * ease;
    if (tracking) {
      const delta = pointerAngle - start - playhead;
      playhead += Math.atan2(Math.sin(delta), Math.cos(delta)) * ease;
    } else {
      playhead += turn * dt / duration;
    }
    playhead = (playhead + turn) % turn;
    draw();
  }

  function sync() {
    cancelAnimationFrame(frame);
    previous = null;
    button.toggleAttribute("data-paused", paused);
    button.title = paused ? "Play animation" : "Pause animation";
    button.setAttribute("aria-label", button.title);
    if (!paused && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function release() { tracking = false; targetPull = 0; }
  function follow(event) {
    if (paused || event.target.closest("a, button")) { release(); return; }
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left - bounds.width / 2;
    const y = event.clientY - bounds.top - bounds.height / 2;
    const distance = Math.hypot(x, y) / size;
    if (!size || distance < .12 || distance > .59) { release(); return; }
    tracking = true;
    pointerAngle = Math.atan2(y, x);
    targetPull = Math.max(-.018, Math.min(.025, (distance - .425) * .3));
  }

  portrait.addEventListener("pointermove", follow);
  portrait.addEventListener("pointerdown", follow);
  portrait.addEventListener("pointerleave", release);
  portrait.addEventListener("pointercancel", release);
  portrait.addEventListener("pointerup", event => { if (event.pointerType !== "mouse") release(); });
  button.addEventListener("click", () => { paused = !paused; release(); sync(); });
  motion.addEventListener("change", () => { paused = motion.matches; release(); sync(); });
  document.addEventListener("visibilitychange", sync);
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(portrait);
  window.addEventListener("resize", resize);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(portrait);
  }
  button.hidden = false;
  resize();
  sync();
}

animatePortrait();
