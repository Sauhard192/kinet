// Templates modelled on real objects: a departure board, window blinds, a
// book, dominoes, slot-machine reels, a pinboard and a
// magnifying lens. Every pose is a pure function of the loop phase.
import { mod, TAU } from "./math.js";
import { beat } from "./carousel2d.js";
import { centered, choice, clamp01, cubicBezier, inOutCubic as ease, lerp, setting, span, stage } from "./multiscene.js";

const sine = (t) => (t >= 1 ? 1 : (1 - Math.cos(Math.PI * t)) / 2);
const radians = (degrees) => (degrees * Math.PI) / 180;
// A repeatable 0..1 value for whole-number inputs.
const hash = (a, b = 0, c = 0) => mod(Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453);

// One large image, centred: Card size is the share of the frame it fills.
const board = (e, ratio = e.ratio, room = 1) => {
  const w = (Math.min(e.fw, e.fh * room * ratio) / 10) * e.size;
  return { w, h: w / ratio };
};
// Adds a rectangular piece of image i: (x, y, w, h) are fractions of the
// whole image, measured from its top left.
const addPiece = (e, i, size, [x, y, w, h], pose) =>
  e.add(i, { region: [x, 1 - y - h, w, h], width: w * size.w, height: h * size.h, surface: 1, group: e, ...pose });

// The same piece printed on a card's back, so it reads upright once the card
// has turned half way over: `flip` is the axis it turns on. Drawing real
// fronts and backs lets the change happen exactly edge-on to the camera.
const addBack = (e, i, size, [x, y, w, h], flip, pose) =>
  addPiece(e, i, size, [x, y, w, h], {
    facing: -1,
    ...pose,
    region: flip === "x" ? [x, 1 - y, w, -h] : [x + w, 1 - y - h, -w, h],
  });

// ── Split Flap ───────────────────────────────────────────────────────────
// A departure board: the image is a grid of tiles, each flapping through a
// few images before it lands on its part of the next one.
export function splitFlap(e) {
  const size = board(e),
    cols = Math.max(1, choice(e, "flapCols", 6)),
    rows = Math.max(1, choice(e, "flapRows", 4)),
    flips = Math.max(1, choice(e, "flips", 3)),
    order = choice(e, "flapOrder", 0),
    active = 1 - setting(e, "hold", 35) / 100;
  const { index, local } = beat(e.phase, e.n);
  const cw = 1 / cols,
    ch = 1 / rows,
    gap = (Math.min(size.w * cw, size.h * ch) * setting(e, "tileGap", 2)) / 100,
    gx = gap / size.w,
    // The seam between a tile's two halves is thinner than the tile gap.
    gy = gap / size.h;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const delay = order === 0 ? c / Math.max(1, cols - 1)
        : order === 1 ? (c + r) / Math.max(1, cols + rows - 2)
        : hash(c, r);
      // Each tile starts on its own beat, flaps quickly, then slows to its image.
      const start = active * (delay * 0.5 + hash(c + 2, r + 9) * 0.06),
        p = (1 - Math.pow(1 - span(local, start, start + active * 0.44), 1.5)) * flips,
        step = Math.min(flips, Math.floor(p)),
        f = p - step;
      const image = (k) => k <= 0 ? index : k >= flips ? index + 1 : index + 1 + Math.floor(hash(c + 7, r + 3, k + index) * e.n);
      const x = c * cw + gx / 2,
        w = cw - gx,
        half = ch / 2 - gy / 2 - gy * 0.15,
        top = r * ch + gy / 2,
        low = (r + 0.5) * ch + gy * 0.15;
      const px = (x + w / 2 - 0.5) * size.w,
        hinge = (0.5 - (r + 0.5) * ch) * size.h,
        reach = (gy * 0.15 + half / 2) * size.h;
      const upper = (i, pose) => addPiece(e, i, size, [x, top, w, half], { x: px, ...pose }),
        lower = (i, pose) => addPiece(e, i, size, [x, low, w, half], { x: px, ...pose });
      if (step >= flips || f <= 0) {
        upper(image(step), { y: hinge + reach });
        lower(image(step), { y: hinge - reach });
        continue;
      }
      // The flap swings down over the hinge: the old top half until it is
      // level, then the new bottom half on its back.
      const fall = Math.min(1, f / 0.8),
        a = Math.PI * Math.pow(fall, 1.7) - 0.2 * Math.sin(Math.PI * span(f, 0.8, 1)),
        lift = Math.sin(a),
        flap = { y: hinge + Math.cos(a) * reach, z: lift * reach + 0.012 };
      upper(image(step + 1), { y: hinge + reach, shade: 0.4 + 0.6 * ease(clamp01(a / (Math.PI / 2))) });
      lower(image(step), { y: hinge - reach, shade: 1 - 0.45 * lift * (a > Math.PI / 2 ? 1 : 0.4) });
      upper(image(step), { ...flap, rx: a, facing: 1, shade: 1 - 0.45 * lift });
      addBack(e, image(step + 1), size, [x, low, w, half], "x", { x: px, ...flap, rx: a, shade: 1 - 0.3 * lift });
    }
  }
}

// ── Blinds Turn ──────────────────────────────────────────────────────────
// The image is cut into slats that each turn half way round, one after
// another, to show the next image on their backs.
export function blindsTurn(e) {
  const size = board(e),
    slats = Math.max(1, choice(e, "slats", 8)),
    flat = choice(e, "slatAxis", 0) === 1,
    stagger = setting(e, "stagger", 45) / 100,
    active = 1 - setting(e, "hold", 40) / 100;
  const { index, local } = beat(e.phase, e.n);
  const t = clamp01(local / active);
  // At rest the slats meet: draw the image whole, without seams.
  if (t <= 0 || t >= 1) {
    addPiece(e, t >= 1 ? index + 1 : index, size, [0, 0, 1, 1], {});
    return;
  }
  const lead = stagger * 0.7;
  const angle = (k) => {
    const delay = (k / Math.max(1, slats - 1)) * lead;
    return Math.PI * sine(span(t, delay, delay + 1 - lead));
  };
  for (let k = 0; k < slats; ) {
    // Neighbours still at rest (or already turned) stay one piece, so a seam
    // only opens when its slat starts to move.
    const a = angle(k),
      resting = a <= 0 || a >= Math.PI;
    let end = k + 1;
    if (resting) while (end < slats && angle(end) === a) end++;
    const at = (k + end) / 2 / slats - 0.5,
      share = (end - k) / slats,
      lift = Math.sin(a);
    const piece = flat ? [0, k / slats, 1, share] : [k / slats, 0, share, 1];
    const pose = {
      ...(flat ? { y: -at * size.h, rx: a } : { x: at * size.w, ry: a }),
      // Slats sink a little as they turn, and catch the light on one side.
      z: -0.35 * lift,
      shade: 1 - 0.5 * lift,
    };
    if (a < Math.PI) addPiece(e, index, size, piece, { ...pose, facing: 1 });
    if (a > 0) addBack(e, index + 1, size, piece, flat ? "x" : "y", pose);
    k = end;
  }
}

// ── Page Turn ────────────────────────────────────────────────────────────
// An open book. Each beat the right-hand page lifts, curls over the spine
// and lands on the left, uncovering the next spread.
export function pageTurn(e) {
  const spread = choice(e, "pageStyle", 0) === 1,
    lag = 0.04 + (setting(e, "pageCurl", 55) / 100) * 0.36,
    active = 1 - setting(e, "hold", 35) / 100;
  // Leaves headroom for the lifted page.
  const book = board(e, spread ? e.ratio : e.ratio * 2, 0.85),
    pw = book.w / 2;
  e.rotation = [-radians(setting(e, "bookTilt", 16)), 0, 0];
  // Single images take two per spread, so an odd count needs two passes.
  const spreads = spread || e.n % 2 ? e.n : e.n / 2;
  const { index: b, local } = beat(e.phase, spreads);
  const left = (k) => spread ? { i: k, x: 0, w: 0.5 } : { i: 2 * k, x: 0, w: 1 },
    right = (k) => spread ? { i: k, x: 0.5, w: 0.5 } : { i: 2 * k + 1, x: 0, w: 1 };
  const t = clamp01(local / active);
  // The free edge leads and the spine follows; the lower corner is a touch
  // ahead of the upper one. The renderer bends the page from these.
  const edge = Math.PI * ease(span(t, 0, 1 - lag)),
    root = Math.PI * ease(span(t, lag, 1)),
    lean = Math.cos((edge + root) / 2),
    lift = Math.sin((edge + root) / 2);
  // side: 1 right, -1 left. Resting pages darken into the spine and take the
  // turning page's shadow.
  const resting = (side, page) => e.add(page.i, {
    region: [page.x, 0, page.w, 1],
    x: (side * pw) / 2,
    z: -0.004,
    width: pw,
    height: book.h,
    surface: 1,
    group: e,
    lit: [side, Math.max(0, side * lean), 0.5 * lift, 0],
  });
  const turning = (page, back) => e.add(page.i, {
    region: back ? [page.x + page.w, 0, -page.w, 1] : [page.x, 0, page.w, 1],
    facing: back ? -1 : 1,
    x: pw / 2,
    width: pw,
    height: book.h,
    surface: 1,
    group: e,
    page: [t, lag, 0.05, 1],
    lit: [1, 0, 0, 0],
  });
  const still = t <= 0 || t >= 1,
    now = t >= 1 ? b + 1 : b;
  resting(-1, left(now));
  resting(1, right(still ? now : b + 1));
  if (!still) {
    turning(right(b), false);
    turning(left(b + 1), true);
  }
}

// ── Domino Wave ──────────────────────────────────────────────────────────
// Cards stand in a row. The far one tips, each knocks over the next, and
// they lie with the next image on their backs; then they rise again.
const topple = cubicBezier(0.62, 0, 0.6, 1);
// The longest delay between neighbours (as a share of one card's fall) that
// keeps a falling card from cutting through the next: by the time it leans
// far enough to touch, its neighbour has to be leaning at least as far.
const dominoSteps = new Map();
function dominoStep(gap, down) {
  const key = gap.toFixed(3);
  if (!dominoSteps.has(key)) {
    const angles = Array.from({ length: 201 }, (_, k) => down * topple(k / 200));
    let step = 0.6,
      reached = 0;
    angles.forEach((a, k) => {
      const touch = Math.atan2(Math.sin(a) - gap, Math.cos(a));
      while (reached < 200 && angles[reached] < touch) reached++;
      if (touch > 0) step = Math.min(step, (k - reached) / 200);
    });
    dominoSteps.set(key, Math.max(0.02, step));
  }
  return dominoSteps.get(key);
}
export function dominoWave(e) {
  const w = e.size,
    h = w / e.ratio,
    gap = (h * setting(e, "dominoGap", 50)) / 100;
  // Never quite level, so the fallen cards lie like shingles.
  const down = 1.45;
  e.rotation = [radians(setting(e, "dominoTilt", 30)), radians(setting(e, "dominoTurn", -32)), 0];
  const fall = span(e.phase, 0.04, 0.46),
    rise = span(e.phase, 0.56, 0.96);
  // Every card falls along the same curve, each a step behind the last.
  const step = dominoStep(gap / h, down),
    each = 1 / (1 + step * (e.n - 1)),
    riseStep = Math.max(step, 0.28),
    riseEach = 1 / (1 + riseStep * (e.n - 1));
  for (let k = 0; k < e.n; k++) {
    const a = rise > 0
      ? down * (1 - ease(span(rise, k * riseStep * riseEach, (k * riseStep + 1) * riseEach)))
      : down * topple(span(fall, k * step * each, (k * step + 1) * each));
    const pose = {
      y: -h * 0.3 + (Math.cos(a) * h) / 2,
      // Centred on the row and the ground it falls onto.
      z: (k - (e.n - 1) / 2) * gap - h * 0.55 + (Math.sin(a) * h) / 2,
      rx: a,
      width: w,
      height: h,
      surface: 1,
      group: `domino-${k}`,
    };
    e.add(k, { ...pose, facing: 1, shade: 1 - 0.3 * Math.sin(a) });
    // The back is printed so it reads upright once the card has fallen.
    e.add(k + 1, { ...pose, facing: -1, region: [0, 1, 1, -1], shade: 0.6 + 0.4 * Math.sin(a) });
  }
}

// ── Slot Reels ───────────────────────────────────────────────────────────
// Drums of images spin with motion blur and stop one after another.
const spinCurve = cubicBezier(0.35, 0, 0.3, 1);
export function slotReels(e) {
  const reels = Math.max(1, choice(e, "reels", 3)),
    offset = choice(e, "landing", 0) === 1 ? 0 : 1,
    blur = setting(e, "motionBlur", 50) / 50;
  const w = e.size,
    h = w / e.ratio,
    gap = 1 + setting(e, "gap", 6) / 100,
    pitch = h * gap,
    cell = TAU / 8,
    radius = pitch / cell;
  const settled = 1 - setting(e, "hold", 25) / 100;
  for (let r = 0; r < reels; r++) {
    // Cells travelled per spin: later reels run further. Skip a distance
    // that would put the same image in two neighbouring cells.
    let run = 8 + 4 * r;
    while (e.n > 1 && mod(run - 2, e.n) === 0) run++;
    const start = 0.02 * r,
      stop = lerp(0.6, 1, reels > 1 ? r / (reels - 1) : 1) * settled;
    const position = (phase) => {
      const { index, local } = beat(mod(phase), e.n);
      return (index + spinCurve(span(local, start, stop))) * run
        // Rolls a little past the stop, then settles back.
        + 0.07 * (1 - Math.cos(TAU * span(local, stop - 0.16, stop + 0.09)));
    };
    const pos = position(e.phase),
      dt = 0.0005,
      // The loop point always falls at rest, so clamping there is exact.
      speed = Math.abs(position(Math.min(0.99999, e.phase + dt)) - position(Math.max(0, e.phase - dt))) / (2 * dt * e.p.duration);
    const image = (c) => {
      const spin = Math.floor(c / run);
      return spin + (c - spin * run) + r * offset;
    };
    const smear = Math.min(1, speed * 0.035 * blur),
      // At speed the gaps smear away too, instead of strobing.
      full = h * lerp(1, gap, Math.round(span(smear, 0.04, 0.2) * 8) / 8);
    for (let c = Math.ceil(pos - 1.95); c <= pos + 1.95; c++) {
      const a = (c - pos) * cell;
      e.add(image(c), {
        x: (r - (reels - 1) / 2) * w * gap,
        y: Math.sin(a) * radius,
        z: (Math.cos(a) - 1) * radius,
        rx: -a,
        width: w,
        height: full,
        surface: 1,
        cylinderRadius: radius,
        blurY: smear,
        group: `reel-${r}`,
        shade: 0.12 + 0.88 * Math.pow(Math.max(0, Math.cos(a)), 1.6),
      });
    }
  }
}

// ── Pinboard ─────────────────────────────────────────────────────────────
// Printed photos get pinned up one by one and swing on their pins; the
// oldest drops off as each new one arrives.
const PINS = ["#e5484d", "#2f7bff", "#f5b301", "#30a46c"];
const circle = (x, y, r) => Array.from({ length: 28 }, (_, k) => [x + r * Math.cos((k / 28) * TAU), y + r * Math.sin((k / 28) * TAU)]);
export function pinboard(e) {
  const st = stage(e, 0),
    shown = Math.max(1, Math.min(e.n - 1, choice(e, "photosShown", 7))),
    sway = setting(e, "sway", 50) / 50;
  const { index, local } = beat(e.phase, e.n),
    seconds = e.p.duration / e.n;
  const border = setting(e, "photoBorder", 5) / 100;
  // Oldest first, so newer photos overlap them.
  for (let age = shown; age >= 0; age--) {
    const k = mod(index - age, e.n);
    const leaving = age === shown ? span(local, 0.1, 0.8) : 0;
    if (leaving >= 1) continue;
    const time = (age + local) * seconds,
      arrive = age === 0 ? span(time, 0, 0.45) : 1;
    const aspect = e.aspect(k),
      w = e.size * Math.sqrt(aspect),
      h = w / aspect,
      edge = Math.min(w, h) * border;
    // Evenly scattered spots; neighbours in time land far apart.
    const px = lerp(st.W * 0.2, st.W * 0.8, mod(0.5 + k * 0.7549)),
      py = lerp(st.H * 0.08, st.H * 0.62, mod(0.3 + k * 0.5698));
    const swing = 0.3 * sway * Math.exp(-1.5 * Math.max(0, time - 0.3)) * Math.sin(Math.max(0, time - 0.3) * 6.5) * (k % 2 ? -1 : 1);
    const rot = (hash(k, 5) - 0.5) * 0.22
      + swing
      + 0.018 * sway * Math.sin(TAU * (2 + (k % 3)) * e.phase + k * 2.1)
      + leaving * leaving * (k % 2 ? 0.7 : -0.7);
    const scale = 1 + 0.45 * Math.pow(1 - arrive, 3) - 0.03 * Math.sin(Math.PI * span(time, 0.38, 0.62)),
      alpha = Math.min(1, arrive * 3),
      drop = st.H * 1.5 * Math.pow(leaving, 2.2);
    const hang = (h / 2 + edge * 0.1) * scale;
    const x = px - Math.sin(rot) * hang,
      y = py + drop + Math.cos(rot) * hang;
    if (border > 0) st.draw(k, centered(x, y, (w + 2 * edge) * scale, (h + 2 * edge) * scale), { rot, alpha, fill: "#fbfaf6" });
    st.draw(k, centered(x, y, w * scale, h * scale), { rot, alpha, cast: border === 0 });
    // The pin goes in as the photo lands and comes out as it leaves.
    const pin = age === 0 ? span(time, 0.22, 0.42) : age === shown ? 1 - span(local, 0, 0.1) : 1;
    if (pin > 0) {
      const r = 0.17 * (1 + 1.2 * (1 - pin)),
        cy = py - 0.5 * (1 - pin);
      const dot = (dx, dy, size, fill, strength = 1) =>
        st.draw(k, centered(px + dx, cy + dy, size * 2, size * 2), { fill, cast: false, alpha: pin * strength, outline: circle(px + dx, cy + dy, size) });
      dot(0.05, 0.08, r, "#000000", 0.25);
      dot(0, 0, r, PINS[k % PINS.length]);
      dot(-r * 0.3, -r * 0.3, r * 0.32, "#ffffff", 0.7);
    }
  }
}

// ── Lens Sweep ───────────────────────────────────────────────────────────
// A magnifying lens glides over a wall of images and swells whatever is
// under it. The renderer bends the cards; this places the wall and the lens.
export function lensSweep(e) {
  const cols = Math.max(1, choice(e, "lensCols", 4)),
    gap = setting(e, "gap", 4) / 100;
  const cw = e.fw / cols,
    w = cw / (1 + gap),
    h = w / e.ratio,
    ch = h + cw - w;
  // Always a middle row, and enough rows to run off both edges.
  const half = Math.ceil((e.fh / 2 - h / 2) / ch);
  const radius = (setting(e, "lensSize", 56) / 100) * 5;
  const path = (p) => [Math.sin(TAU * p) * e.fw * 0.3, Math.sin(TAU * 2 * p) * e.fh * 0.27];
  let [x, y] = path(e.phase);
  if (choice(e, "lensPath", 0) === 1) {
    // Rest on a card, then move to the next, round the same loop.
    const stops = 6;
    const at = (k) => {
      const [sx, sy] = path((mod(k, stops) + 0.5) / stops);
      const c = Math.max(0, Math.min(cols - 1, Math.round(sx / cw + (cols - 1) / 2)));
      return [(c - (cols - 1) / 2) * cw, Math.round(sy / ch) * ch];
    };
    const { index, local } = beat(e.phase, stops),
      t = ease(span(local, 0, 0.55)),
      from = at(index),
      to = at(index + 1);
    x = lerp(from[0], to[0], t);
    y = lerp(from[1], to[1], t);
  }
  e.lens = { x, y, radius, zoom: Math.max(1, setting(e, "lensZoom", 2.4)) };
  for (let r = -half; r <= half; r++) {
    for (let c = 0; c < cols; c++) {
      e.add(c + (r + half) * (cols + 1), {
        x: (c - (cols - 1) / 2) * cw,
        y: -r * ch,
        width: w,
        height: h,
        surface: 1,
      });
    }
  }
}
