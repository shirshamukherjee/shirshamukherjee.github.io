/* An angular gesture, a plucked string, and a chirp share the same baseline. */
function animatePortrait() {
  const canvas = document.querySelector(".gesture");
  const button = document.querySelector(".motion-toggle");
  if (!canvas || !button) return;
  const context = canvas.getContext("2d");
  if (!context) return;

  const portrait = canvas.parentElement;
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  let paused = media.matches;
  let visible = true;
  let frame = 0;
  let previous = 0;
  let seconds = 0;
  let lean = 0;

  function heightAt(x, t) {
    const cycle = t / 4;
    const blend = (1 - Math.cos(Math.PI * (cycle % 1))) / 2;
    const angle = x * Math.PI * 2;
    const form = Math.asin(Math.sin(angle * 1.5 + .35)) * .8;
    const string = Math.sin(angle * 2.1 + t * .72);
    const chirp = Math.sin(angle * (.9 + 3 * x) - t * .42);
    const shapes = [form, string, chirp];
    const mode = Math.floor(cycle) % shapes.length;
    return shapes[mode] * (1 - blend) + shapes[(mode + 1) % shapes.length] * blend;
  }

  function draw() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    const gradient = context.createLinearGradient(0, 0, width, 0);
    gradient.addColorStop(0, "rgba(255,174,140,0)");
    gradient.addColorStop(.15, "#ffae8c");
    gradient.addColorStop(.57, "#fff0d8");
    gradient.addColorStop(.83, "#9ce9ee");
    gradient.addColorStop(1, "rgba(156,233,238,0)");
    context.strokeStyle = gradient;
    for (let strand = 0; strand < 5; strand++) {
      context.beginPath();
      context.lineWidth = strand === 2 ? 1.7 : 1;
      context.globalAlpha = strand === 2 ? .98 : .38;
      for (let i = 0; i <= 180; i++) {
        const x = i / 180;
        const envelope = Math.sin(Math.PI * x);
        const wave = heightAt(x + strand * .015, seconds);
        const y = (.68 - x * .12 + envelope * wave * (.24 + lean * .045)
          + (strand - 2) * .019 * envelope) * height;
        if (i === 0) context.moveTo(0, y);
        else context.lineTo(x * width, y);
      }
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  function tick(now) {
    if (previous && now - previous < 32) {
      frame = requestAnimationFrame(tick);
      return;
    }
    if (previous) seconds += Math.min((now - previous) / 1000, .1);
    previous = now;
    draw();
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    previous = 0;
    button.toggleAttribute("data-paused", paused);
    const label = paused ? "Play animation" : "Pause animation";
    button.setAttribute("aria-label", label);
    button.title = label;
    draw();
    if (!paused && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  button.hidden = false;
  button.addEventListener("click", () => { paused = !paused; sync(); });
  portrait.addEventListener("pointermove", (event) => {
    if (paused) return;
    const bounds = portrait.getBoundingClientRect();
    lean = 2 * (event.clientY - bounds.top) / bounds.height - 1;
  });
  portrait.addEventListener("pointerleave", () => { lean = 0; });
  media.addEventListener("change", () => { paused = media.matches; sync(); });
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("resize", sync);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(portrait);
  }
  sync();
}

animatePortrait();
