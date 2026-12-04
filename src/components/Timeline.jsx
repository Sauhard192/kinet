import React, { useEffect, useRef } from "react";
import { IconButton } from "./Icon.jsx";
export default function Timeline({
  project,
  clock,
  playing,
  setPlaying,
  seek,
  onRestart,
}) {
  const seekRef = useRef(null),
    label = useRef(null);
  useEffect(() => {
    let f;
    function update() {
      let t = clock.current.time;
      if (seekRef.current) seekRef.current.value = t;
      if (label.current)
        label.current.textContent = `${t.toFixed(1)}s / ${project.duration.toFixed(1)}s`;
      f = requestAnimationFrame(update);
    }
    update();
    return () => cancelAnimationFrame(f);
  }, [project.duration]);
  return (
    <div className="timeline">
      <div className="transport">
        <IconButton
          variant="primary"
          name={playing ? "pause" : "play"}
          label={playing ? "Pause (Space)" : "Play (Space)"}
          onClick={() => setPlaying(!playing)}
        />
        <IconButton variant="secondary" name="restart" label="Restart" onClick={onRestart} />
        <input
          ref={seekRef}
          aria-label="Playback position"
          type="range"
          min="0"
          max={project.duration}
          step="0.01"
          defaultValue="0"
          onChange={(e) => seek(+e.target.value)}
        />
        <span ref={label} className="time-label">
          0.0s / {project.duration.toFixed(1)}s
        </span>
      </div>
    </div>
  );
}
