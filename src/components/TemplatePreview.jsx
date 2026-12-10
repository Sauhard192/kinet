import React, { useEffect, useRef, useState } from "react";
import Modal from "./Modal.jsx";
import Button from "./Button.jsx";
import { IconButton } from "./Icon.jsx";
import { groupLabel } from "./Gallery.jsx";
import { popHeart } from "./TemplatesView.jsx";
import { initialProject, ratios, switchTemplate } from "../engine/model.js";
import { draw, prepareRenderer } from "../engine/renderEngine.js";
import { toggleFavorite, useFavorites } from "../engine/favorites.js";

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Plays one template large, exactly as a new project would start with it.
function PreviewCanvas({ project }) {
  const ref = useRef(null);
  const [state, setState] = useState("loading");
  useEffect(() => {
    const canvas = ref.current;
    let frame = 0,
      stopped = false;
    setState("loading");
    const start = performance.now();
    const paint = (now) => {
      if (stopped) return;
      const dpr = window.devicePixelRatio || 1,
        width = Math.round(canvas.clientWidth * dpr),
        height = Math.round(canvas.clientHeight * dpr);
      if (width && height) {
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        const reduced = reducedMotion();
        try {
          draw(canvas.getContext("2d"), width, height, project,
            reduced ? 2 : ((now - start) / 1000) % project.duration);
        } catch {
          setState("error");
          return;
        }
        if (reduced) return;
      }
      frame = requestAnimationFrame(paint);
    };
    prepareRenderer(project)
      .then(() => {
        if (stopped) return;
        setState("ready");
        frame = requestAnimationFrame(paint);
      })
      .catch(() => !stopped && setState("error"));
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
    };
  }, [project]);
  return (
    <div className="template-preview-stage" style={{ "--ratio": ratios[project.ratio] }}>
      <canvas ref={ref} aria-hidden="true" />
      {state !== "ready" && (
        <p className="template-preview-status" role="status">
          {state === "error" ? "Preview unavailable" : "Loading preview…"}
        </p>
      )}
    </div>
  );
}

// Home page template preview: look first, then start a project on purpose.
// templates: the cards currently shown, in order, for previous / next.
export default function TemplatePreview({ templates, name, onChange, onClose, onUse, busy, onFavoriteAdded }) {
  const favorites = useFavorites();
  const index = templates.findIndex((t) => t.name === name);
  const current = templates[index];
  const [project, setProject] = useState(() => switchTemplate(initialProject(), name));
  useEffect(() => setProject(switchTemplate(initialProject(), name)), [name]);
  const step = (by) => {
    if (templates.length < 2) return;
    onChange(templates[(index + by + templates.length) % templates.length].name);
  };
  const stepRef = useRef(step);
  stepRef.current = step;
  const useButton = useRef(null);
  useEffect(() => {
    // After the dialog opens (it focuses its first button), start on the
    // main action so Enter uses the template.
    const frame = requestAnimationFrame(() => useButton.current?.focus());
    // ← / → step through the templates from anywhere in the dialog.
    const onKey = (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); stepRef.current(-1); }
      if (e.key === "ArrowRight") { e.preventDefault(); stepRef.current(1); }
      // Enter opens the template unless another button has focus (Enter
      // then presses that button, e.g. the heart).
      if (e.key === "Enter" && !e.target.closest("button, input, textarea, a")) {
        e.preventDefault();
        useButton.current?.click();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  const favorite = favorites.includes(name);
  return (
    <Modal className="template-preview-dialog" title={`${name} preview`} hideHeader onClose={onClose}>
      <div className="template-preview">
        <PreviewCanvas project={project} />
        <div className="template-preview-bar">
          <div className="template-preview-title">
            <h2 className="text-heading">{name}</h2>
            {current && <span>{groupLabel(current.group)}</span>}
          </div>
          <div className="template-preview-actions">
            <IconButton
              name={favorite ? "heartFilled" : "heart"}
              label={favorite ? `Remove ${name} from favourites` : `Add ${name} to favourites`}
              aria-pressed={favorite}
              size="lg"
              className={`template-preview-favorite${favorite ? " is-favorite" : ""}`}
              onClick={(e) => {
                const button = e.currentTarget;
                toggleFavorite(name);
                if (favorite) return;
                popHeart(button, { ring: false });
                onFavoriteAdded();
              }}
            />
            {templates.length > 1 && (
              <div className="template-preview-steps">
                <IconButton name="chevron" label="Previous template" size="lg" className="template-preview-prev" onClick={() => step(-1)} />
                <IconButton name="chevron" label="Next template" size="lg" className="template-preview-next" onClick={() => step(1)} />
              </div>
            )}
            <Button ref={useButton} variant="primary" size="lg" className="template-preview-use"
              aria-keyshortcuts="Enter" disabled={busy} onClick={() => onUse(name)}>
              Use this template
              {/* Enter also works from the preview itself (see onKey). */}
              <kbd className="keyboard-only" aria-hidden="true">↵</kbd>
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
