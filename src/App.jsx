import { markTemplateUsed } from "./engine/newTemplates.js";
import { importImages, uploadSlots } from "./engine/mediaImport.js";
import { newLogo } from "./engine/logo.js";
import Button from "./components/Button.jsx";
import HoverTooltip from "./components/HoverTooltip.jsx";
import ProjectsPage from "./components/ProjectsPage.jsx";
import { libraryInitialized, markLibraryInitialized, listProjects, putProject, removeProject, activeProjectId, setActiveProjectId, projectBytes, PROJECT_STORAGE_LIMIT, newProjectId } from "./engine/projectLibrary.js";
import { normalizeControlValue } from "./engine/controls.js";
import React, { useCallback, useEffect, useRef, useState } from "react";
import LeftPanel from "./components/LeftPanel.jsx";
import { navigate, useRoute } from "./router.js";
import { APP_VERSION } from "./version.js";
import TemplateSearch from "./components/TemplateSearch.jsx";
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
  hasUploadedMedia,
} from "./engine/model.js";
import { chooseSaveFile, saveFiles, writeSaveFile } from "./engine/saveFile.js";
import ExportModal from "./components/ExportModal.jsx";
import LoadingScreen from "./components/LoadingScreen.jsx";
import useSheetDrag from "./components/useSheetDrag.js";
import { scrubTarget } from "./engine/scrub.js";
const STORAGE = "kinet-local-project-v1";
const PROJECT_FILE_EXTENSION = ".kinet.json";
const projectFileName = (data) => `${(data.name || "showcase").replace(/[\/\\:*?"<>|]/g, "-")}${PROJECT_FILE_EXTENSION}`;
const projectFileBlob = (data) => new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
const RECENT_TEMPLATES = "kinet-recent-templates";
const LEFT_TAB = "kinet-left-tab";
// Matches the toast exit animation length in styles.css.
const TOAST_EXIT_MS = 180;
function loadLeftTab() {
  try {
    return localStorage.getItem(LEFT_TAB) === "media" ? "media" : "templates";
  } catch {
    return "templates";
  }
}
function loadRecentTemplates() {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_TEMPLATES));
    return Array.isArray(list) ? list.filter((n) => typeof n === "string").slice(0, 5) : [];
  } catch {
    return [];
  }
}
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
const DRAFT_KEY = "kinet-template-draft";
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
  const [upload, setUpload] = useState(null);
  const uploadRun = useRef(null);
  const pickerProject = useRef(null);
  useEffect(() => () => { uploadRun.current = null; }, []);
  const [project, setProject] = useState(load);
  const saveReturnModal = useRef(null);
  // The page comes from the address (see router.js): home or the editor.
  const route = useRoute();
  const view = route.page === "editor" ? "editor" : "projects";
  const [records, setRecords] = useState([]);
  const recordsRef = useRef([]), currentId = useRef(null);
  // A new project (blank, or from a template) stays a draft, kept only in
  // memory, until its first change: trying templates or opening New and
  // leaving leaves nothing in the library.
  // { id, project: the untouched start, template: name, or null for blank }.
  const draft = useRef(null);
  const [libraryReady, setLibraryReady] = useState(false);
  const [libraryBusy, setLibraryBusy] = useState(false);
  const [libraryError, setLibraryError] = useState("");
  const [storageNoticeHidden, setStorageNoticeHidden] = useState(false);
  useEffect(() => {
    setStorageNoticeHidden(false);
    if (!libraryError) return;
    const timer = setTimeout(() => setStorageNoticeHidden(true), 10000);
    return () => clearTimeout(timer);
  }, [libraryError]);
  const updateRecords = (rows) => { recordsRef.current = rows; setRecords(rows); };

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
    // Editor-only: the logo is selected on the stage (handles, nudging).
    [logoPicked, setLogoPicked] = useState(false),
    // Editor-only: show the logo's margin edge while its Margin slider moves.
    [marginPreview, setMarginPreview] = useState(false),
    // Editor-only hover links, never saved and never part of undo:
    // canvasSlot — slot of the card under the mouse (lights up its list row);
    // listSlot — slot hovered in the media list (fades the other cards).
    [canvasSlot, setCanvasSlot] = useState(-1),
    [listSlot, setListSlot] = useState(-1),
    // Open panel on narrow screens: "templates", "media" or "properties".
    [panel, setPanel] = useState(null),
    // Phones and tablets: whether the open panel's sheet is pulled up to full height.
    [sheetFull, setSheetFull] = useState(false),
    // Left panel tab on wide screens (remembered between visits).
    [leftTab, setLeftTabState] = useState(loadLeftTab),
    [modal, setModal] = useState(null),
    [toast, setToast] = useState(""),
    [saved, setSaved] = useState(true),
    [recentTemplates, setRecentTemplates] = useState(loadRecentTemplates);
  const canvasRef = useRef(null),
    fileRef = useRef(null),
    importRef = useRef(null),
    uploadTarget = useRef(0),
    toastTimer = useRef(null),
    marginTimer = useRef(null);
  // Live slider moves show the margin edge at once; it lingers briefly after
  // the slider settles (or a typed value lands) so the change can be seen.
  const previewMargin = (live) => {
    clearTimeout(marginTimer.current);
    setMarginPreview(true);
    if (!live) marginTimer.current = setTimeout(() => setMarginPreview(false), 700);
  };
  // A sheet opens at half height each time a panel opens or changes.
  useEffect(() => setSheetFull(false), [panel]);
  // Stable, so a re-render mid-drag doesn't reset the sheet's drag listeners.
  const closePanel = useCallback(() => setPanel(null), []);
  useSheetDrag({ open: !!panel, full: sheetFull, onFull: setSheetFull, onClose: closePanel });
  // tone: "success" (default) or "error"; errors get a warning icon and role="alert".
  const notify = (message, tone = "success") => {
    // A fresh id remounts the toast so a new message replays the enter animation;
    // "leaving" plays the exit animation before the toast is removed.
    setToast({ message, tone, id: Date.now() });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      setToast((t) => t && { ...t, leaving: true });
      toastTimer.current = setTimeout(() => setToast(""), TOAST_EXIT_MS);
    }, 3500);
  };
  const setLeftTab = (tab) => {
    setLeftTabState(tab);
    try { localStorage.setItem(LEFT_TAB, tab); } catch { /* storage unavailable */ }
    // On narrow screens the open sheet follows the tab.
    setPanel((open) => (open === "templates" || open === "media" ? tab : open));
  };
  // The tab shown: an open narrow-screen sheet decides, else the saved tab.
  const shownTab = panel === "templates" || panel === "media" ? panel : leftTab;
  const change = (fn, commit = true) => {
    const next = rememberTemplate(
      typeof fn === "function" ? fn(projectRef.current) : fn,
    );
    const used = recordsRef.current.reduce((sum, row) => sum + (row.id === currentId.current ? 0 : row.bytes), 0);
    if (used + projectBytes(next) > PROJECT_STORAGE_LIMIT) {
      const message = "Not enough storage. Delete a project or use fewer images.";
      setLibraryError(message); notify(message, "error"); return false;
    }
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
    return true;
  };
  const selectTemplate = (name) => {
    change((p) => switchTemplate(p, name));
    // Start the new template from 0 but keep the current play/pause state.
    clock.current.time = 0;
    setSelected(-1);
    setRecentTemplates((list) => {
      const next = [name, ...list.filter((n) => n !== name)].slice(0, 5);
      try { localStorage.setItem(RECENT_TEMPLATES, JSON.stringify(next)); } catch { /* storage unavailable */ }
      return next;
    });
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
  const installProject = (id, next) => {
    currentId.current = id;
    setActiveProjectId(id);
    projectRef.current = next;
    setProject(next);
    history.current = [next]; historyIndex.current = 0;
    refreshHistory((n) => n + 1);
    clock.current.time = 0; setSelected(-1); setLogoPicked(false); setPanel(null); setModal(null);
    setSaved(true);
  };
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        let rows = await listProjects();
        if (!rows.length && !(await libraryInitialized())) {
          const migrated = await putProject("initial-project", projectRef.current, { touch: false });
          rows = [migrated];
        }
        await markLibraryInitialized();
        if (cancelled) return;
        if (!rows.length) {
          updateRecords([]); installProject(null, initialProject());
          setLibraryReady(true); return;
        }
        const active = rows.find((row) => row.id === activeProjectId()) || [...rows].sort((a, b) => b.updatedAt - a.updatedAt)[0];
        updateRecords(rows);
        installProject(active.id, validateProject(active.project));
        setLibraryReady(true);
      } catch (err) {
        if (!cancelled) { setLibraryError(err.message); setSaved(false); }
      }
    })();
    return () => { cancelled = true; };
  }, []);
  const persistCurrent = async () => {
    if (!libraryReady) throw Error("Storage unavailable. Download your project to keep your changes.");
    if (!currentId.current) return;
    const id = currentId.current, next = projectRef.current;
    if (draft.current?.id === id) {
      // Unchanged (undo back to the start counts as unchanged): nothing to keep.
      if (next === draft.current.project) { setSaved(true); return; }
      draft.current = null;
      sessionStorage.removeItem(DRAFT_KEY);
    }
    const existing = recordsRef.current.find((row) => row.id === id);
    if (existing && JSON.stringify(existing.project) === JSON.stringify(next)) { setSaved(true); return; }
    await putProject(id, next);
    updateRecords(await listProjects());
    if (currentId.current === id && projectRef.current === next) setSaved(true);
  };
  useEffect(() => {
    if (clock.current.time > project.duration) clock.current.time = project.duration;
    if (!libraryReady || view !== "editor" || !currentId.current) return;
    setSaved(false);
    const t = setTimeout(() => {
      persistCurrent().then(() => { setLibraryError(""); }).catch((err) => {
        setSaved(false); setLibraryError(err.message);
      });
    }, 700);
    return () => clearTimeout(t);
  }, [project, libraryReady, view]);
  useEffect(() => {
    if (!libraryReady) return;
    const flush = () => { if (document.visibilityState === "hidden") persistCurrent().catch(() => {}); };
    const warn = (event) => { if (!saved) { event.preventDefault(); event.returnValue = ""; } };
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("beforeunload", warn);
    return () => { document.removeEventListener("visibilitychange", flush); window.removeEventListener("beforeunload", warn); };
  }, [libraryReady, saved]);
  const libraryAction = async (action) => {
    if (libraryBusy) return;
    setLibraryBusy(true); setLibraryError("");
    try { await action(); }
    catch (err) { setLibraryError(err.message); notify(err.message, "error"); }
    finally { setLibraryBusy(false); }
  };
  const showProjects = () => libraryAction(async () => {
    try { await persistCurrent(); } catch (err) { setLibraryError(err.message); }
    navigate({ page: "projects" });
  });
  const openProject = (id) => libraryAction(async () => {
    if (id !== currentId.current) {
      await persistCurrent();
      const row = recordsRef.current.find((item) => item.id === id);
      installProject(id, validateProject(row.project));
    }
    navigate({ page: "editor", projectId: id });
  });
  const addProject = async (next) => {
    await persistCurrent();
    const id = newProjectId();
    await putProject(id, next);
    updateRecords(await listProjects());
    installProject(id, next);
    navigate({ page: "editor", projectId: id });
  };
  // Start a new project as a draft (see `draft`): saved on its first change.
  // template: a template name, or null for a blank project. The tab
  // remembers the draft, so a refresh reopens the same one.
  const startDraft = (template, id = newProjectId()) => {
    const next = template ? switchTemplate(initialProject(), template) : initialProject();
    draft.current = { id, project: next, template };
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ id, template })); } catch {}
    installProject(id, next);
  };
  const startFromTemplate = async (template) => {
    await persistCurrent();
    startDraft(template);
    navigate({ page: "editor", projectId: draft.current.id });
  };
  // Follow the address: Back / Forward, a refresh or a typed link. Leaving the
  // editor saves first (as the Home button does); an editor address opens
  // that project, or goes home if it no longer exists.
  const shownPage = useRef(null);
  useEffect(() => {
    if (!libraryReady) return;
    let cancelled = false;
    (async () => {
      if (route.page === "editor") {
        if (route.projectId !== currentId.current) {
          const row = recordsRef.current.find((item) => item.id === route.projectId);
          let stored;
          try { stored = JSON.parse(sessionStorage.getItem(DRAFT_KEY)); } catch {}
          if (!row && stored?.id === route.projectId) {
            // A refreshed (or reopened) draft: start it again, still unsaved.
            try { await persistCurrent(); } catch (err) { setLibraryError(err.message); }
            if (cancelled) return;
            startDraft(stored.template, stored.id);
            shownPage.current = route.page;
            return;
          }
          if (!row) {
            navigate({ page: "projects" }, { replace: true });
            notify("Project not found. It may have been deleted, or it lives in another browser.", "error");
            return;
          }
          try { await persistCurrent(); } catch (err) { setLibraryError(err.message); }
          if (cancelled) return;
          installProject(row.id, validateProject(row.project));
        }
      } else if (shownPage.current === "editor") {
        try { await persistCurrent(); } catch (err) { setLibraryError(err.message); }
        setModal(null); setPlaying(false);
      }
      shownPage.current = route.page;
    })();
    return () => { cancelled = true; };
  }, [route, libraryReady]);
  // Using a template in the editor, however it got there, retires its New tag.
  useEffect(() => {
    if (view === "editor") markTemplateUsed(project.template);
  }, [view, project.template]);
  // The tab title names the page (also shown in the Back / Forward menus).
  useEffect(() => {
    document.title = view === "editor"
      ? `${project.name || "Untitled showcase"} · kinet`
      : route.page === "templates" ? "Templates · kinet" : "Projects · kinet";
  }, [view, route.page, project.name]);
  const renameProject = async (id, name) => {
    const row = recordsRef.current.find((item) => item.id === id);
    await putProject(id, { ...(id === currentId.current ? projectRef.current : row.project), name });
    updateRecords(await listProjects());
    if (id === currentId.current) {
      const next = { ...projectRef.current, name };
      installProject(id, next);
    }
  };
  const deleteProject = async (id) => {
    await removeProject(id);
    updateRecords(await listProjects());
    if (id === currentId.current) installProject(null, initialProject());
  };
  const savingFile = useRef(false);
  const downloadProject = async (data) => {
    if (savingFile.current) return false;
    savingFile.current = true;
    try {
      const name = projectFileName(data);
      const destination = await chooseSaveFile(name, "application/json", ".json");
      await writeSaveFile(destination, projectFileBlob(data), name);
      notify(destination ? "Project file saved" : "Project download started");
      return true;
    } catch (error) {
      if (error.name !== "AbortError") notify(`Could not save project file: ${error.message}`, "error");
      return false;
    } finally { savingFile.current = false; }
  };
  // Several project files at once: into one chosen folder where the browser
  // allows it, otherwise as separate downloads.
  const downloadProjects = async (list) => {
    if (list.length === 1) return downloadProject(list[0]);
    if (savingFile.current) return false;
    savingFile.current = true;
    try {
      const toFolder = await saveFiles(list.map((data) => ({ name: projectFileName(data), blob: () => projectFileBlob(data) })), PROJECT_FILE_EXTENSION);
      notify(toFolder ? `${list.length} project files saved` : `${list.length} project downloads started`);
      return true;
    } catch (error) {
      if (error.name !== "AbortError") notify(`Could not save project files: ${error.message}`, "error");
      return false;
    } finally { savingFile.current = false; }
  };
  useEffect(() => {
    function key(e) {
      // Switches and checkboxes keep undo/redo; other fields keep their keys.
      const toggle = e.target.tagName === "INPUT" && e.target.type === "checkbox";
      const undoKey = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z";
      const blocked = modal || upload || view !== "editor" || !libraryReady;
      // ⌘K / Ctrl+K opens template search from anywhere in the editor, fields included.
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "k" && !blocked) {
        e.preventDefault();
        setModal("template-search");
        return;
      }
      // ⌘E / Ctrl+E opens Export, fields included (overrides the browser's own ⌘E).
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "e" && !blocked) {
        e.preventDefault();
        setModal("export");
        return;
      }
      if (
        (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName) && !(toggle && undoKey)) ||
        e.target.isContentEditable ||
        blocked
      )
        return;
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setModal("template-search");
        return;
      }
      if (e.key === "?" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setModal("help");
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        setPlaying((v) => !v);
      }
      // Scrub keys, unless something focused already used the key (the stage
      // nudges with arrows, a picked-up slot reorders) or owns arrows (lists).
      if (!e.defaultPrevented && !e.target.closest?.('[role="listbox"], [role="menu"], [role="tablist"], [role="radiogroup"]')) {
        const target = scrubTarget(e, clock.current.time, projectRef.current.duration);
        if (target !== null) {
          e.preventDefault();
          seek(target);
        }
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      }
      if (e.key === "Escape") {
        setPanel(null);
        setSelected(-1);
        setLogoPicked(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        requestSaveProject();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [modal, upload, view, libraryReady]);
  const cancelUpload = () => {
    uploadRun.current = null;
    setUpload(null);
  };
  const runUpload = async (request) => {
    if (uploadRun.current) return;
    const token = {};
    uploadRun.current = token;
    const { files, target, base } = request;
    const cancelled = () => uploadRun.current !== token || projectRef.current !== base;
    // The first images into a project (only samples or empty slots so far)
    // replace the samples outright: the slots become just these images.
    const first = target !== "background" && target !== "logo" && !hasUploadedMedia(base);
    const slots = uploadSlots(base,target,first);
    setUpload({stage:"processing", current:0, total:files.length});
    try {
      const result = await importImages(files,slots.length,{
        cancelled,
        progress:(current,total)=> { if (!cancelled()) setUpload({stage:"processing",current,total}); },
      });
      if (cancelled() || !result) {
        if (uploadRun.current === token) { setUpload(null); notify("Upload cancelled because the project changed. Please try again.", "error"); }
        return;
      }
      const { media, failures, skipped, total } = result;
      let replaced = 0, stored = true;
      if (media.length) {
        const arr = [...base.media];
        media.forEach((item,i)=> { if (base.media[slots[i]]) replaced++; arr[slots[i]]=item; });
        stored = change(target === "background" ? { ...base,bgImage:media[0].src,bgMode:"Image" }
          : target === "logo" ? { ...base,logo:base.logo ? { ...base.logo,src:media[0].src,name:media[0].name } : newLogo(media[0].src,media[0].name) }
          : first ? { ...base,media:[...media],count:media.length,placeholders:false }
          : { ...base,media:arr,count:Math.max(base.count,...slots.slice(0,media.length).map((i)=>i+1)) });
        // A new image shows on the stage as it is, without the selection highlight.
        // Clears the list spotlight too: focus stays on the clicked slot row.
        if (stored && typeof target === "number") { setSelected(-1); setListSlot(-1); }
        // A logo needs no upload summary: it shows up on the stage at once.
        if (target === "logo" && stored) {
          setUpload(null);
          notify(base.logo ? "Logo replaced" : "Logo added");
          return;
        }
      }
      // A clean upload confirms with a toast; the summary dialog stays for skips,
      // failures and storage errors, which need details the user can read.
      if (stored && media.length && !failures.length && !skipped) {
        const images = (n) => `${n} image${n === 1 ? "" : "s"}`;
        setUpload(null);
        notify(target === "background" ? "Background image added"
          : replaced === media.length ? `Replaced ${images(replaced)}`
          : replaced ? `Added ${images(media.length - replaced)}, replaced ${replaced}`
          : `Added ${images(media.length)}`);
        return;
      }
      // A batch that would overflow storage is rejected as a whole.
      setUpload({stage:"result", total, uploaded:stored ? media.length : 0, replaced:stored ? replaced : 0, failures, skipped});
    } catch (error) {
      if (uploadRun.current === token) { setUpload(null); notify(error.message, "error"); }
    } finally { if (uploadRun.current === token) uploadRun.current=null; }
  };
  const readFiles = (files, target, base = projectRef.current) => {
    if (uploadRun.current) return;
    const list=Array.from(files);
    if (!list.length) return;
    if (base !== projectRef.current) { notify("The project changed. Please select your images again.", "error"); return; }
    // New images fill the empty slots, then add slots; existing images stay.
    runUpload({files:list,target,base});
  };
  const chooseMedia = (target, files) => {
    if (uploadRun.current) return;
    if (files) { readFiles(files,target); return; }
    pickerProject.current=projectRef.current;
    uploadTarget.current=target;
    fileRef.current.multiple=target!=="background" && target!=="logo";
    fileRef.current.click();
  };
  const createShowcase = () => libraryAction(() => startFromTemplate(null));
  const requestSaveProject = () => {
    saveReturnModal.current = modal;
    setModal("save-project");
  };
  const saveProject = () => downloadProject(projectRef.current);
  // Unsaved only means "not saved yet" while autosave is pending; with a
  // library error it means the save failed.
  // An untouched template draft isn't saved, so it claims nothing.
  const untouchedDraft = draft.current?.id === currentId.current && project === draft.current?.project;
  const saveStatus = saved ? "saved" : libraryError ? "error" : "saving";
  return (
    <div
      className={view === "projects" ? "projects-shell" : `editor ${panel ? "show-" + panel : ""}${panel && sheetFull ? " sheet-full" : ""}`}
      // Images dragged into the editor bring up the Media tab, so they can be
      // dropped straight onto a slot.
      onDragEnter={(e) => {
        if (view !== "projects" && e.dataTransfer.types.includes("Files") && shownTab !== "media") setLeftTab("media");
      }}
    >
      <HoverTooltip />
      {!libraryError && <LoadingScreen ready={libraryReady} />}
      {view === "projects" ? <ProjectsPage records={records} currentId={currentId.current} onDismissError={() => setLibraryError("")}
        busy={libraryBusy || !libraryReady} error={libraryError}
        onNew={createShowcase} onImport={() => importRef.current.click()} onOpen={openProject}
        tab={route.page === "templates" ? "templates" : "projects"} filter={route.filter || "all"} onNavigate={navigate}
        onUseTemplate={(name) => libraryAction(() => startFromTemplate(name))}
        onRename={renameProject} onDelete={deleteProject} onDownload={downloadProject} onDownloadMany={downloadProjects}
        onDuplicate={(id) => libraryAction(async () => {
          const row = recordsRef.current.find((item) => item.id === id);
          await putProject(newProjectId(), { ...row.project, name: `${row.project.name || "Untitled showcase"} copy` });
          updateRecords(await listProjects());
        })} /> : <>
      <header className="topbar">
        {/* The wordmark is the way back to Projects (hover shows "All projects"). */}
        <Button
          className="topbar-home"
          title="All projects"
          aria-label="All projects"
          disabled={libraryBusy || !libraryReady}
          onClick={showProjects}
        >
          <span className="topbar-home__logo">kinet</span>
        </Button>
        <span className="topbar-separator" aria-hidden="true" />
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
          onBlur={(e) => {
            // Scroll back to the start so a long name shows its "…" ending.
            e.currentTarget.scrollLeft = 0;
            change((p) => ({ ...p, name: p.name?.trim() || "Untitled showcase" }));
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
        />
        <div className="header-actions">
          {!untouchedDraft && <span
            className={`save-state save-state--${saveStatus}`}
            data-tooltip={
              saveStatus === "saved"
                ? "Saved in this browser"
                : saveStatus === "saving"
                  ? "Saving your changes in this browser"
                  : "Changes couldn’t be saved in this browser. Use Save to download a backup file."
            }
          >
            <i />
            {saveStatus === "saved" ? "Saved locally" : saveStatus === "saving" ? "Saving…" : "Couldn’t save"}
          </span>}
          <Button variant="secondary" className="save-button"
            aria-label="Save project file"
            title="Save project file"
            onClick={requestSaveProject}
          >
            <Icon name="save" /><span>Save</span>
          </Button>
          <Button variant="primary" className="export-button"
            aria-label="Export"
            title="Export (⌘E)"
            onClick={() => {
              setModal("export");
            }}
          >
            <Icon name="export" /><span>Export</span>
          </Button>
          <IconButton
            name="help"
            label="Editor help (?)"
            onClick={() => setModal("help")}
          />
        </div>
      </header>
      {libraryError && !storageNoticeHidden && <div className="editor-storage-notice" role="alert"><span>{libraryError}</span> <Button onClick={saveProject}>Save project file</Button> <Button onClick={showProjects}>All projects</Button><IconButton name="close" label="Dismiss warning" onClick={() => setStorageNoticeHidden(true)} /></div>}
      <LeftPanel
        tab={shownTab}
        onTab={setLeftTab}
        onClose={() => setPanel(null)}
        templates={{
          current: project.template,
          onSelect: selectTemplate,
          onOpenSearch: () => setModal("template-search"),
        }}
        media={{
          project,
          change,
          onMedia: chooseMedia,
          selected,
          onSelect: setSelected,
          linkedSlot: canvasSlot,
          onListSlot: setListSlot,
        }}
      />
      <main className="workspace" aria-label="Editor canvas">
        <Stage
          project={project}
          projectRef={projectRef}
          clock={clock}
          canvasRef={canvasRef}
          onSelect={(slot) => { setSelected(slot); setLogoPicked(false); }}
          logoPicked={logoPicked && !!project.logo}
          showLogoMargin={marginPreview && !!project.logo}
          onLogoPick={(picked) => { setLogoPicked(picked); if (picked) setSelected(-1); }}
          onLogo={(update, commit) =>
            change((p) => (p.logo ? { ...p, logo: { ...p.logo, ...update } } : p), commit)
          }
          onLogoReplace={() => chooseMedia("logo")}
          onLogoRemove={() => {
            change((p) => ({ ...p, logo: null }));
            setLogoPicked(false);
            notify("Logo removed");
          }}
          focusSlot={listSlot < project.count ? listSlot : -1}
          onCanvasSlot={setCanvasSlot}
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
          onMedia={(slot, files) => {
            // Replacing a card's image: show its slot in the Media tab too.
            setSelected(slot);
            setLeftTab("media");
            chooseMedia(slot, files);
          }}
          onDropFiles={(files) => {
            setLeftTab("media");
            chooseMedia("bulk", files);
          }}
        />
        <Timeline
          project={project}
          clock={clock}
          playing={playing}
          setPlaying={setPlaying}
          seek={seek}
          onRestart={() => { clock.current.time = 0; }}
        />
      </main>
      <Properties
        project={project}
        change={change}
        setting={setting}
        onBackground={() => chooseMedia("background")}
        onLogo={(files) => chooseMedia("logo", files)}
        onMarginPreview={previewMargin}
        onClose={() => setPanel(null)}
        notify={notify}
      />
      <nav className="mobile-nav">
        <Button
          className={panel === "templates" ? "active" : ""}
          aria-pressed={panel === "templates"}
          onClick={() => setPanel(panel === "templates" ? null : "templates")}
        >
          <Icon name={panel === "templates" ? "gridFilled" : "grid"} />
          Templates
        </Button>
        <Button
          className={panel === "media" ? "active" : ""}
          aria-pressed={panel === "media"}
          onClick={() => setPanel(panel === "media" ? null : "media")}
        >
          <Icon name="image" />
          Media
        </Button>
        <Button
          className={panel === "properties" ? "active" : ""}
          aria-pressed={panel === "properties"}
          onClick={() => setPanel(panel === "properties" ? null : "properties")}
        >
          <Icon name={panel === "properties" ? "slidersFilled" : "sliders"} />
          Properties
        </Button>
      </nav>
      </>}
      <input
        hidden
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          readFiles(e.target.files, uploadTarget.current, pickerProject.current);
          e.target.value = "";
        }}
      />
      <input
        hidden
        ref={importRef}
        type="file"
        accept=".json,.kinet.json"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          await libraryAction(async () => {
            if (file.size > PROJECT_STORAGE_LIMIT) throw Error("This project file exceeds the 100 MB storage limit.");
            const next = validateProject(JSON.parse(await file.text()));
            await addProject(next);
            notify("Project imported");
          });
        }}
      />

      {upload && <Modal className="project-action-dialog bulk-upload-dialog" title={upload.stage === "processing" ? "Uploading images" : "Upload complete"} onClose={cancelUpload}>
        {upload.stage === "processing" && <>
          <p role="status" className="modal-description">Processing {upload.current} of {upload.total} files…</p>
          <div className="modal-actions modal-actions--stacked">
            <Button variant="secondary" size="lg" className="full" onClick={cancelUpload}>Cancel upload</Button>
          </div>
        </>}
        {upload.stage === "result" && <>
          <p role="status" className="modal-description">Uploaded {upload.uploaded} of {upload.total} images.
            {upload.uploaded>0 && ` Added ${upload.uploaded-upload.replaced}; replaced ${upload.replaced}.`}
            {!upload.uploaded && " Your project was left unchanged."}
          </p>
          {(upload.skipped>0 || upload.failures.length>0) && <p className="bulk-upload-warning" role="status">
            {upload.skipped>0 && `Skipped ${upload.skipped} files because the 24-slot limit was reached.`}
            {upload.skipped>0 && upload.failures.length>0 && " "}
            {upload.failures.length>0 && `Could not import ${upload.failures.length} files. See the details below.`}
          </p>}
          {upload.failures.length>0 && <details className="bulk-upload-failures"><summary>Files not imported</summary><ul>{upload.failures.map((failure,i)=><li key={i}>{failure}</li>)}</ul></details>}
          {libraryError && <p className="bulk-upload-warning" role="alert">Changes could not be saved locally. {libraryError}</p>}
          <div className="modal-actions modal-actions--stacked">
          <Button variant="primary" size="lg" className="full" onClick={cancelUpload}>Done</Button>
          </div>
        </>}
      </Modal>}
      {modal === "template-search" && (
        <TemplateSearch
          current={project.template}
          recent={recentTemplates}
          onSelect={selectTemplate}
          onClose={() => setModal(null)}
        />
      )}
      {modal === "export" && (
        <ExportModal
          project={project}
          onClose={() => setModal(null)}
          onStart={() => setPlaying(false)}
        />
      )}
      {modal === "save-project" && (
        <Modal title="Save project file?" onClose={() => setModal(saveReturnModal.current)}>
          <p className="modal-description">
            Download “{project.name || "Untitled showcase"}” as a project file,
            including your images and settings. You can open it later to continue editing.
          </p>
          <Button variant="primary" size="lg" className="full" onClick={async () => {
            if (await saveProject()) setModal(saveReturnModal.current);
          }}>
            <Icon name="save" /> Save project file
          </Button>
          <Button variant="secondary" size="lg" className="subtle-button full"
            onClick={() => setModal(saveReturnModal.current)}>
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
            <p className="keyboard-only">
              <kbd>Space</kbd>
              <span>Play or pause the animation</span>
            </p>
            <p className="keyboard-only">
              <kbd>← / →</kbd>
              <span>Step one frame · add Shift to jump one second</span>
            </p>
            <p className="keyboard-only">
              <kbd>, / .</kbd>
              <span>Step one frame back or forward</span>
            </p>
            <p className="keyboard-only">
              <kbd>Home / End</kbd>
              <span>Go to the start or end</span>
            </p>
            <p className="keyboard-only">
              <kbd>⌘ / Ctrl Z</kbd>
              <span>Undo · add Shift to redo</span>
            </p>
            <p className="keyboard-only">
              <kbd>⌘ / Ctrl K</kbd>
              <span>Search templates · or press /</span>
            </p>
            <p className="keyboard-only">
              <kbd>⌘ / Ctrl E</kbd>
              <span>Export video</span>
            </p>
            <p className="keyboard-only">
              <kbd>⌘ / Ctrl S</kbd>
              <span>Save a project file</span>
            </p>
            <p>
              <kbd>Drag</kbd>
              <span>Move the composition on the canvas</span>
            </p>
            <p className="keyboard-only">
              <kbd>Arrow keys</kbd>
              <span>Nudge the composition when the canvas is focused · add Shift for bigger steps</span>
            </p>
            <p>
              <kbd>Double-click</kbd>
              <span>Replace a card’s image</span>
            </p>
            <p className="keyboard-only">
              <kbd>?</kbd>
              <span>Show this help</span>
            </p>
          </div>
          <p className="modal-description">
            Adjust the template controls, then use playback to preview your
            loop.
          </p>
          <p className="help-version">Kinet {APP_VERSION}</p>
        </Modal>
      )}
      {toast && (
        <div key={toast.id} className={`toast toast--${toast.tone}${toast.leaving ? " toast--leaving" : ""}`} role={toast.tone === "error" ? "alert" : "status"}>
          <Icon name={toast.tone === "error" ? "alert" : "check"} />
          {toast.message}
        </div>
      )}
    </div>
  );
}
