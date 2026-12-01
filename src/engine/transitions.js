const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const number = (v, fallback, min, max) => Number.isFinite(v) ? clamp(v, min, max) : fallback;
export function normalizeTransitions(value, duration) {
  const v = value || {};
  // Each side can be switched off on its own; saved projects without the flag
  // keep both sides on.
  const effect = (source = {}) => ({
    enabled: source.enabled !== false,
    style: ["Fade", "Scale + fade", "Slide + fade"].includes(source.style) ? source.style : "Fade",
    direction: ["Up", "Down", "Left", "Right"].includes(source.direction) ? source.direction : "Up",
    duration: number(source.duration, 1, 0.1, 60),
    stagger: source.stagger === true,
    amount: number(source.amount, 50, 0, 90),
  });
  const intro = effect(v.intro), outro = effect(v.outro);
  // Only sides that play share the loop.
  const used = (intro.enabled ? intro.duration : 0) + (outro.enabled ? outro.duration : 0);
  const factor = used > 0 ? Math.min(1, duration / used) : 1;
  intro.duration *= factor;
  outro.duration *= factor;
  return { enabled: v.enabled === true, intro, outro };
}
const ease = (v) => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
// Placement order, not media slot index: repeated images reveal independently.
export function applyTransitions(cards, project, time, frameWidth, frameHeight) {
  const config = normalizeTransitions(project.transitions, project.duration);
  if (!config.enabled) return;
  const t = ((time % project.duration) + project.duration) % project.duration;
  const count = Math.max(1, cards.length - 1);
  cards.forEach((card, index) => {
    card.transitionX = 0;
    card.transitionY = 0;
    for (const [kind, effect] of [["intro", config.intro], ["outro", config.outro]]) {
      if (!effect.enabled) continue;
      const order = kind === "intro" ? index / count : 1 - index / count;
      const stagger = effect.stagger ? effect.amount / 100 : 0;
      const delay = order * effect.duration * stagger;
      const elapsed = kind === "intro" ? t : t - (project.duration - effect.duration);
      const progress = ease((elapsed - delay) / (effect.duration * (1 - stagger)));
      const visibility = kind === "intro" ? progress : 1 - progress;
      card.opacity *= visibility;
      if (effect.style === "Scale + fade") card.scale *= 0.75 + 0.25 * visibility;
      if (effect.style === "Slide + fade") {
        const distance = (1 - visibility) * 0.15 * (kind === "intro" ? -1 : 1);
        const [x, y] = { Up: [0, 1], Down: [0, -1], Left: [-1, 0], Right: [1, 0] }[effect.direction];
        card.transitionX += x * distance * frameWidth;
        card.transitionY += y * distance * frameHeight;
      }
    }
  });
}
