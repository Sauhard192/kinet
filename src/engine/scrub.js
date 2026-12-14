// Keyboard scrubbing, following common video-editor keys:
//   ← / →  or  , / .   one frame back / forward
//   Shift + ← / →      one second back / forward
//   Home / End         start / end
// One frame matches the default export rate (30 fps).
export const FRAME = 1 / 30;

// The time a scrub key moves to from `time`, or null when the key isn't one.
// The caller clamps the result to the timeline.
export function scrubTarget(e, time, duration) {
  if (e.metaKey || e.ctrlKey || e.altKey) return null;
  const step = e.shiftKey ? 1 : FRAME;
  switch (e.key) {
    case "ArrowLeft": return time - step;
    case "ArrowRight": return time + step;
    case ",": return time - FRAME;
    case ".": return time + FRAME;
    case "Home": return 0;
    case "End": return duration;
    default: return null;
  }
}
