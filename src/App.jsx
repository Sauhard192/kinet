import Button from "./components/Button.jsx";
import { normalizeControlValue } from "./engine/controls.js";
import React, { useEffect, useRef, useState } from "react";
import Gallery from "./components/Gallery.jsx";
import Properties from "./components/Properties.jsx";
import Stage from "./components/Stage.jsx";
import Timeline from "./components/Timeline.jsx";
import Modal from "./components/Modal.jsx";
import Icon, { IconButton } from "./components/Icon.jsx";
import {
  initialProject,
  validateProject,
  rememberTemplate,
  switchTemplate,
} from "./engine/model.js";
import { download } from "./engine/export.js";
import ExportModal from "./components/ExportModal.jsx";
const STORAGE = "kinet-local-project-v1";
// Older browser saves are recognized by their schema and storage suffix.
// Keep the original entries intact; autosave writes the Kinet namespace.
function readStoredValue(suffix) {
  try {
    const current = localStorage.getItem(`kinet${suffix}`);
    if (current !== null) return current;
    const projectSuffix = "-local-project-v1";
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key === STORAGE || !key?.endsWith(projectSuffix)) continue;
      try {
        validateProject(JSON.parse(localStorage.getItem(key)));
        return localStorage.getItem(
          key.slice(0, -projectSuffix.length) + suffix,
        );
      } catch {
        // Ignore unrelated or malformed storage entries.
      }
    }
  } catch {
    // Storage can be unavailable in private or restricted browser contexts.
  }
  return null;
}
function load() {
  try {
    return validateProject(JSON.parse(readStoredValue("-local-project-v1")));
  } catch {
    return initialProject();
  }
}
export default function App() {
  useEffect(() => {
    const root = document.documentElement;
    const pointerFocus = () => { root.dataset.focusInput = "pointer"; };
    const keyboardFocus = (event) => {
      if (["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
        root.dataset.focusInput = "keyboard";
      }
    };
    document.addEventListener("pointerdown", pointerFocus, true);
    document.addEventListener("keydown", keyboardFocus, true);
    return () => {
      document.removeEventListener("pointerdown", pointerFocus, true);
      document.removeEventListener("keydown", keyboardFocus, true);
      delete root.dataset.focusInput;
    };
  }, []);
  const [project, setProject] = useState(load);
  const projectRef = useRef(project);
  const history = useRef([project]);
  const historyIndex = useRef(0);
  const [, refreshHistory] = useState(0);
  const [playing, setPlaying] = useState(
    () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const clock = useRef({ time: 0 });
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const [selected, setSelected] = useState(-1),
    [panel, setPanel] = useState(null),
    [modal, setModal] = useState(null),
    [toast, setToast] = useState(""),
    [saved, setSaved] = useState(true);
  const canvasRef = useRef(null),
    fileRef = useRef(null),
    importRef = useRef(null),
    uploadTarget = useRef(0),
    toastTimer = useRef(null);
  const notify = (message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3500);
  };
  const change = (fn, commit = true) => {
    const next = rememberTemplate(
      typeof fn === "function" ? fn(projectRef.current) : fn,
    );
    projectRef.current = next;
    setProject(next);
    setSaved(false);
    if (
      commit &&
      JSON.stringify(next) !==
        JSON.stringify(history.current[historyIndex.current])
    ) {
      history.current = history.current.slice(0, historyIndex.current + 1);
      history.current.push(next);
      if (history.current.length > 80) history.current.shift();
      historyIndex.current = history.current.length - 1;
      refreshHistory((n) => n + 1);
    }
  };
  const undo = () => {
    if (historyIndex.current <= 0) return;
    historyIndex.current--;
    const p = history.current[historyIndex.current];
    projectRef.current = p;
    setProject(p);
    refreshHistory((n) => n + 1);
  };
  const redo = () => {
    if (historyIndex.current >= history.current.length - 1) return;
    historyIndex.current++;
    const p = history.current[historyIndex.current];
    projectRef.current = p;
    setProject(p);
    refreshHistory((n) => n + 1);
  };
  const setting = (key, value, commit = true) =>
    change(
      (p) => ({
        ...p,
        settings: {
          ...p.settings,
          [key]: normalizeControlValue(
            p.template,
            key,
            value ?? p.settings[key],
          ),
        },
      }),
      commit,
    );
  const seek = (time) => {
    clock.current.time = Math.max(
      0,
      Math.min(projectRef.current.duration, time),
    );
    setPlaying(false);
  };
  useEffect(() => {
    let frame, last;
    const tick = (now) => {
      if (playingRef.current && last)
        clock.current.time =
          (clock.current.time + Math.min((now - last) / 1000, 0.1)) %
          projectRef.current.duration;
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    if (clock.current.time > project.duration)
      clock.current.time = project.duration;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE, JSON.stringify(project));
        setSaved(true);
      } catch {
        setSaved(false);
      }
    }, 700);
    return () => clearTimeout(t);
  }, [project]);
  useEffect(() => {
    function key(e) {
      if (
        ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName) ||
        e.target.isContentEditable ||
        modal
      )
        return;
      if (e.code === "Space") {
        e.preventDefault();
        setPlaying((v) => !v);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      }
      if (e.key === "Escape") {
        setPanel(null);
        setSelected(-1);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveProject();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [modal]);
  const readFiles = async (files, target) => {
    try {
      const list = Array.from(files).slice(0, 24);
      if (!list.length) return;
      const media = await Promise.all(
        list.map(
          (file) =>
            new Promise((resolve, reject) => {
              if (!file.type.startsWith("image/"))
                return reject(
                  Error("Please choose an image (PNG, JPG, SVG, WebP or GIF)."),
                );
              if (file.size > 10 * 1024 * 1024)
                return reject(Error("Choose images smaller than 10 MB."));
              const reader = new FileReader();
              reader.onload = () =>
                resolve({ src: reader.result, name: file.name });
              reader.onerror = () =>
                reject(Error("This image could not be read."));
              reader.readAsDataURL(file);
            }),
        ),
      );
      change((p) => {
        if (target === "background")
          return { ...p, bgImage: media[0].src, bgMode: "Image" };
        const arr = [...p.media];
        media.forEach((m, j) => {
          if (target + j < 24) arr[target + j] = m;
        });
        return {
          ...p,
          media: arr,
          count: Math.max(p.count, Math.min(24, target + media.length)),
        };
      });
      notify(media.length > 1 ? `${media.length} images added` : "Image added");
    } catch (e) {
      notify(e.message);
    }
  };
  const chooseMedia = (target, files) => {
    if (files) {
      readFiles(files, target);
      return;
    }
    uploadTarget.current = target;
    fileRef.current.multiple = typeof target === "number";
    fileRef.current.click();
  };
  const createShowcase = () => {
    change(initialProject());
    clock.current.time = 0;
    setSelected(-1);
    setModal(null);
    notify("New showcase created · Undo to restore the previous project");
  };
  const saveProject = () => {
    download(
      new Blob([JSON.stringify(projectRef.current, null, 2)], {
        type: "application/json",
      }),
      `${projectRef.current.name || "showcase"}.kinet.json`,
    );
    notify("Project file saved");
  };
  return (
    <div className={`editor ${panel ? "show-" + panel : ""}`}>
      <header className="topbar">
        <div className="brand">
          <span className="text-display">kinet</span>
        </div>
        <Button
          className="projects-button"
          aria-label="Projects"
          onClick={() => setModal("projects")}
        >
          <Icon name="folder" />
          <span>Projects</span>
        </Button>
        <div className="history-buttons">
          <IconButton
            variant="secondary" name="undo"
            label="Undo (⌘Z)"
            disabled={historyIndex.current === 0}
            onClick={undo}
          />
          <IconButton
            variant="secondary" name="redo"
            label="Redo (⌘⇧Z)"
            disabled={historyIndex.current === history.current.length - 1}
            onClick={redo}
          />
        </div>
        <input
          className="project-name"
          aria-label="Project name"
          value={project.name}
          onChange={(e) =>
            change((p) => ({ ...p, name: e.target.value }), false)
          }
          onBlur={() => change((p) => p)}
        />
        <div className="header-actions">
          <span
            className="save-state"
            title={
              saved
                ? "Saved in this browser"
                : "Saving, or browser storage full. Use Projects → Save project file."
            }
          >
            <i className={saved ? "" : "pending"} />
            {saved ? "Saved locally" : "Unsaved"}
          </span>
          <Button variant="primary" className="export-button"
            onClick={() => {
              setModal("export");
            }}
          >
            <Icon name="export" /> Export
          </Button>
          <IconButton
            name="help"
            label="Editor help"
            onClick={() => setModal("help")}
          />
        </div>
      </header>
      <Gallery
        current={project.template}
        onSelect={(name) => {
          change((p) => switchTemplate(p, name));
          clock.current.time = 0;
          setPlaying(true);
          setSelected(-1);
        }}
        onClose={() => setPanel(null)}
      />
      <main className="workspace" aria-label="Editor canvas">
        <Stage
          project={project}
          projectRef={projectRef}
          clock={clock}
          canvasRef={canvasRef}
          selected={selected}
          onSelect={setSelected}
          onMedia={chooseMedia}
          onMove={(x, y, commit) =>
            change(
              (p) => ({
                ...p,
                settings: {
                  ...p.settings,
                  x: x === null ? p.settings.x : Math.max(-50, Math.min(50, x)),
                  y: y === null ? p.settings.y : Math.max(-50, Math.min(50, y)),
                },
              }),
              commit,
            )
          }

        />
        <Timeline
          project={project}
          clock={clock}
          playing={playing}
          setPlaying={setPlaying}
          seek={seek}
        />
      </main>
      <Properties
        project={project}
        change={change}
        setting={setting}
        onMedia={chooseMedia}
        onBackground={() => chooseMedia("background")}
        selected={selected}
        onSelect={setSelected}
        onClose={() => setPanel(null)}
        notify={notify}
      />
      <nav className="mobile-nav">
        <Button
          className={panel === "templates" ? "active" : ""}
          onClick={() => setPanel(panel === "templates" ? null : "templates")}
        >
          <Icon name="grid" />
          Templates
        </Button>
        <div className="mobile-history">
          <IconButton
            variant="secondary" name="undo"
            label="Undo"
            disabled={historyIndex.current === 0}
            onClick={undo}
          />
          <IconButton
            variant="secondary" name="redo"
            label="Redo"
            disabled={historyIndex.current === history.current.length - 1}
            onClick={redo}
          />
        </div>
        <Button
          className={panel === "properties" ? "active" : ""}
          onClick={() => setPanel(panel === "properties" ? null : "properties")}
        >
          <Icon name="sliders" />
          Properties
        </Button>
      </nav>
      <input
        hidden
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          readFiles(e.target.files, uploadTarget.current);
          e.target.value = "";
        }}
      />
      <input
        hidden
        ref={importRef}
        type="file"
        accept=".json,.kinet.json"
        onChange={async (e) => {
          try {
            const p = validateProject(
              JSON.parse(await e.target.files[0].text()),
            );
            change(p);
            clock.current.time = 0;
            notify("Project opened");
            setModal(null);
          } catch (err) {
            notify(err.message);
          }
          e.target.value = "";
        }}
      />
      {modal === "export" && (
        <ExportModal
          project={project}
          onClose={() => setModal(null)}
          onStart={() => setPlaying(false)}
        />
      )}
      {modal === "projects" && (
        <Modal title="Your local project" onClose={() => setModal(null)}>
          <p className="modal-description">
            Your current showcase is saved in this browser. Save a project file
            to keep a backup, including your images and template settings.
          </p>
          <div className="project-card">
            <div>
              <span className="text-caption">Current project</span>
              <div className="project-card-title-row">
                <strong>{project.name || "Untitled showcase"}</strong>
                <span>{project.count} {project.count === 1 ? "slot" : "slots"}</span>
              </div>
            </div>
          </div>
          <Button variant="primary" size="lg" className="full" onClick={saveProject}>
            <Icon name="save" />
            Save project file
          </Button>
          <Button
            variant="secondary" size="lg" className="subtle-button full"
            onClick={() => importRef.current.click()}
          >
            <Icon name="folder" />
            Open project file
          </Button>
          <Button
            variant="secondary" size="lg" className="subtle-button full"
            onClick={() => setModal("new-project")}
          >
            <Icon name="plus" />
            New showcase
          </Button>
        </Modal>
      )}
      {modal === "new-project" && (
        <Modal title="Save your current project?" onClose={() => setModal("projects")}>
          <p className="modal-description">
            Starting a new showcase replaces “{project.name || "Untitled showcase"}”
            in this browser. Save a project file first to keep your images and settings.
          </p>
          <Button
            variant="primary" size="lg" className="full"
            onClick={() => {
              saveProject();
              createShowcase();
            }}
          >
            <Icon name="save" />
            Save and create
          </Button>
          <Button variant="secondary" size="lg" className="subtle-button full" onClick={createShowcase}>
            Create without saving
          </Button>
          <Button size="lg" className="subtle-button full" onClick={() => setModal("projects")}>
            Cancel
          </Button>
        </Modal>
      )}
      {modal === "help" && (
        <Modal title="Make your next showcase" onClose={() => setModal(null)}>
          <p className="modal-description">
            Pick a motion template, add your images, then fine-tune the frame
            and appearance.
          </p>
          <div className="help-list">
            <p>
              <kbd>Space</kbd>
              <span>Play or pause the animation</span>
            </p>
            <p>
              <kbd>⌘ / Ctrl Z</kbd>
              <span>Undo · add Shift to redo</span>
            </p>
            <p>
              <kbd>Drag</kbd>
              <span>Move the composition on the canvas</span>
            </p>
            <p>
              <kbd>Double-click</kbd>
              <span>Replace a selected card’s image</span>
            </p>
          </div>
          <p className="modal-description">
            Adjust the template controls, then use playback to preview your
            loop.
          </p>
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <Icon name="check" />
          {toast}
        </div>
      )}
    </div>
  );
}
