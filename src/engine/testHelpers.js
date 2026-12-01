// Shared helpers for the engine tests (not a test file itself).

// Cards carry optional non-numeric fields (null clips, outline arrays, colour
// strings), so check every number found anywhere in the value instead.
export function numbersFinite(value) {
  if (typeof value === "number") return Number.isFinite(value);
  if (value && typeof value === "object")
    return Object.values(value).every(numbersFinite);
  return true;
}

// Bent cards hold a fresh `map(a, v)` closure per call, which deepEqual
// compares by identity. Replace it with sampled points so layouts compare by
// the geometry they produce.
export function comparableLayout(layout) {
  return JSON.parse(
    JSON.stringify(layout, (_, v) =>
      typeof v === "function"
        ? [0, 0.5, 1].flatMap((a) => [0, 1].map((b) => v(a, b)))
        : v,
    ),
  );
}
