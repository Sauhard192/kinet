import React, { useEffect, useRef, useState } from "react";

// Shortest time the bar fills on its own, so a fast load still shows it
// moving (it reaches about two thirds by then) without feeling slow.
const MIN_VISIBLE_MS = 650;
// Finishing: the bar fills to the end, then the screen fades. Matches the
// .loading-screen--done timings in styles.css (fill 0.3s, fade 0.25s after it).
const FINISH_MS = 550;

// Full-screen loader while the project library opens. Loading has no
// measurable steps, so the bar eases forward on its own and fills the rest
// once `ready` is true and the minimum time has passed; then it fades out.
export default function LoadingScreen({ ready }) {
  const shownAt = useRef(performance.now());
  const [finishing, setFinishing] = useState(false);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const wait = Math.max(0, MIN_VISIBLE_MS - (performance.now() - shownAt.current));
    const timer = setTimeout(() => setFinishing(true), wait);
    return () => clearTimeout(timer);
  }, [ready]);
  useEffect(() => {
    if (!finishing) return;
    const timer = setTimeout(() => setGone(true), FINISH_MS);
    return () => clearTimeout(timer);
  }, [finishing]);
  if (gone) return null;
  return (
    <div className={`loading-screen${finishing ? " loading-screen--done" : ""}`} role="status" aria-busy={!ready}>
      <span className="text-display loading-screen__logo">kinet</span>
      <div className="loading-screen__track" aria-hidden="true">
        <div className="loading-screen__fill" />
      </div>
      <span className="sr-only">{ready ? "Project ready" : "Opening your project…"}</span>
    </div>
  );
}
