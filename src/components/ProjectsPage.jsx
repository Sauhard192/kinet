import React, { useEffect, useRef, useState } from "react";
import Button from "./Button.jsx";
import Brand from "./Brand.jsx";
import Modal from "./Modal.jsx";
import Icon, { IconButton } from "./Icon.jsx";
import { groups, ratios, validateProject } from "../engine/model.js";
import { prepareMedia } from "../engine/renderer.js";
import { draw, prepareRenderer } from "../engine/renderEngine.js";
import { PROJECT_STORAGE_LIMIT } from "../engine/projectLibrary.js";
import TemplatesView from "./TemplatesView.jsx";
import { groupLabel } from "./Gallery.jsx";
import { EmptyIcon } from "./UI.jsx";
import { APP_VERSION } from "../version.js";
import useProjectSelection from "./useProjectSelection.js";

const GROUPS_OPEN = "kinet-home-template-groups-open";
const templateCount = groups.reduce((sum, g) => sum + g.items.length, 0);

const HOME_TABS = [
  { value: "projects", label: "Projects", icon: "folder" },
  { value: "templates", label: "Templates", icon: "grid" },
];

function StorageWarning() {
  return <span className="storage-warning">
    <IconButton name="alert" label="Storage nearly full"
      title="Storage nearly full. Back up and delete unused projects." />
  </span>;
}

function Preview({ project: saved }) {
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    // Brought up to date first, as opening it would (renamed templates etc.).
    let project;
    const prepare = async () => {
      project = validateProject(saved);
      await Promise.all([prepareMedia(project), prepareRenderer(project)]);
    };
    prepare().then(() => {
      if (cancelled) return;
      const canvas = ref.current, ratio = ratios[project.ratio] || 1;
      canvas.width = Math.round(480 * Math.min(ratio, 1));
      canvas.height = Math.round(480 / Math.max(ratio, 1));
      draw(canvas.getContext("2d"), canvas.width, canvas.height, project, Math.min(2, project.duration / 2));
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [saved]);
  return <div className="project-library-preview">{failed ? <span>Preview unavailable</span> : <canvas ref={ref} aria-hidden="true" />}</div>;
}
// One decimal; anything stored shows at least 0.1 MB rather than 0.0.
const megabytes = (bytes) => (bytes > 0 ? Math.max(0.1, bytes / 1024 / 1024).toFixed(1) : "0");
function edited(date) {
  const minutes = Math.max(0, Math.floor((Date.now() - date) / 60000));
  if (minutes < 1) return "Edited just now";
  if (minutes < 60) return `Edited ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Edited ${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hours / 24);
  return `Edited ${days} ${days === 1 ? "day" : "days"} ago`;
}
// tab ("projects" | "templates") and filter ("all", "favorites" or a group)
// come from the page address; onNavigate(route) moves to another page.
export default function ProjectsPage({ records, currentId, busy, error, onDismissError, onNew, onImport, onOpen, onRename, onDuplicate, onDelete, onDownload, onDownloadMany, onUseTemplate, tab, filter, onNavigate }) {
  const setTab = (value) => onNavigate(value === "templates" ? { page: "templates", filter: "all" } : { page: "projects" });
  const setFilter = (value) => onNavigate({ page: "templates", filter: value });
  // Whether the Templates row's group list is open (remembered).
  const isGroup = tab === "templates" && filter !== "all" && filter !== "favorites";
  const [groupsOpen, setGroupsOpenState] = useState(() => {
    try {
      const saved = localStorage.getItem(GROUPS_OPEN);
      return saved === null ? isGroup : saved === "1";
    } catch {
      return false;
    }
  });
  const setGroupsOpen = (open) => {
    setGroupsOpenState(open);
    try { localStorage.setItem(GROUPS_OPEN, open ? "1" : "0"); } catch { /* storage unavailable */ }
  };
  // Landing on a group's page (sidebar, pill, link or Back) opens the list,
  // so you can see where you are.
  useEffect(() => {
    if (isGroup && !groupsOpen) setGroupsOpen(true);
  }, [isGroup, filter]);
  const showTemplates = (value) => setFilter(value);
  const templateGroups = groups.map((g) => ({ value: g.name, label: groupLabel(g.name), count: g.items.length }));
  const [action, setAction] = useState(null), [name, setName] = useState("");
  const [working, setWorking] = useState(false), [actionError, setActionError] = useState("");
  const pageRef = useRef(null);
  // Selecting several projects: drag box, checkboxes, and the bar's actions.
  const contentRef = useRef(null), boxRef = useRef(null);
  const { selected, isSelected, toggle, clear, selectAll } = useProjectSelection({
    records, enabled: tab !== "templates", contentRef, boxRef,
  });
  const selecting = selected.length > 0;
  const [savingFiles, setSavingFiles] = useState(false);
  const saveSelected = async () => {
    setSavingFiles(true);
    try { await onDownloadMany(selected.map((record) => record.project)); }
    finally { setSavingFiles(false); }
  };
  useEffect(() => {
    if (tab === "templates") return;
    const key = (e) => {
      if (e.defaultPrevented || e.altKey || document.querySelector("dialog[open]")) return;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName) || e.target.isContentEditable) return;
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "a" && records.length) {
        e.preventDefault(); selectAll();
      } else if (!selecting) return;
      // An open card menu takes Escape first.
      else if (e.key === "Escape" && !pageRef.current?.querySelector(".project-card-menu[open]")) clear();
      else if ((e.key === "Delete" || e.key === "Backspace") && !busy) { e.preventDefault(); beginDelete(selected); }
    };
    // Capture: runs before the card menus' own Escape handling closes them.
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  });
  // ⌘K / Ctrl+K (anywhere, fields included) and / (outside fields) go to the
  // Templates page's search field, switching from Projects if needed. It is
  // focused once the field is on screen (see the effect below).
  const searchInput = useRef(null);
  const focusSearch = useRef(false);
  const [searchRequest, setSearchRequest] = useState(0);
  useEffect(() => {
    const key = (e) => {
      if (e.defaultPrevented || e.altKey || document.querySelector("dialog[open]")) return;
      const commandK = (e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "k";
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName) || e.target.isContentEditable;
      const slash = e.key === "/" && !e.metaKey && !e.ctrlKey && !typing;
      if (!commandK && !slash) return;
      e.preventDefault();
      focusSearch.current = true;
      if (tab !== "templates") setTab("templates");
      setSearchRequest((n) => n + 1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [tab]);
  useEffect(() => {
    if (!focusSearch.current || !searchInput.current) return;
    focusSearch.current = false;
    searchInput.current.focus();
    searchInput.current.select();
  }, [tab, searchRequest]);
  useEffect(() => {
    const dismiss = (event) => {
      pageRef.current?.querySelectorAll(".project-card-menu[open]").forEach((menu) => {
        if (!menu.contains(event.target)) menu.open = false;
      });
    };
    const escape = (event) => {
      if (event.key !== "Escape") return;
      pageRef.current?.querySelectorAll(".project-card-menu[open]").forEach((menu) => {
        menu.open = false;
        menu.querySelector("summary")?.focus();
      });
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const total = records.reduce((sum, row) => sum + row.bytes, 0);
  const percentage = Math.min(100, total / PROJECT_STORAGE_LIMIT * 100);
  const usedMB = megabytes(total);
  const limitMB = PROJECT_STORAGE_LIMIT / 1024 / 1024;
  const sorted = [...records].sort((a, b) => (b.id === currentId) - (a.id === currentId) || b.updatedAt - a.updatedAt);
  const confirm = async () => {
    setWorking(true); setActionError("");
    try {
      if (action.type === "delete") { for (const record of action.records) await onDelete(record.id); }
      else if (action.type === "download") { if (!await onDownload(action.record.project)) return; }
      else await onRename(action.record.id, name.trim() || "Untitled showcase");
      setAction(null);
    } catch (err) { setActionError(err.message); }
    finally { setWorking(false); }
  };
  const begin = (type, record) => { setAction({ type, record }); setName(record.project.name); setActionError(""); };
  const beginDelete = (list) => { setAction({ type: "delete", records: list }); setActionError(""); };
  const deleting = action?.type === "delete" ? action.records : [];
  return <main className="projects-page" ref={pageRef}>
    <div className="home-layout">
    <nav className="home-sidebar" aria-label="Home">
      <div className="home-sidebar-brand"><Brand /></div>
      <div className="home-sidebar-items">
      {HOME_TABS.map((item) => item.value === "projects" ? (
        <button
          type="button"
          key={item.value}
          className="home-sidebar-item"
          aria-current={tab === item.value ? "page" : undefined}
          onClick={() => setTab(item.value)}
        >
          <Icon name={item.icon} />
          {item.label}
          <span className="home-sidebar-count">{records.length}</span>
        </button>
      ) : (
        <div key={item.value} className="home-sidebar-group">
          {/* Templates: the row opens All templates; its chevron only shows or
              hides the group list underneath. */}
          <div
            className={`home-sidebar-row${tab === "templates" && filter !== "all" ? " is-parent" : ""}`}
            aria-current={tab === "templates" && filter === "all" ? "page" : undefined}
          >
            <button type="button" className="home-sidebar-item" onClick={() => showTemplates("all")}>
              <Icon name={item.icon} />
              {item.label}
              <span className="home-sidebar-count">{templateCount}</span>
            </button>
            <button
              type="button"
              className="home-sidebar-toggle"
              aria-expanded={groupsOpen}
              aria-controls="home-template-groups"
              aria-label={groupsOpen ? "Hide template groups" : "Show template groups"}
              onClick={() => setGroupsOpen(!groupsOpen)}
            >
              <Icon name="chevron" size="var(--icon-size-small)" />
            </button>
          </div>
          <div id="home-template-groups" className={`home-sidebar-sublist${groupsOpen ? " is-open" : ""}`} inert={!groupsOpen}>
            <div>
              {templateGroups.map((group) => (
                <button
                  type="button"
                  key={group.value}
                  className="home-sidebar-subitem"
                  aria-current={tab === "templates" && filter === group.value ? "page" : undefined}
                  onClick={() => showTemplates(group.value)}
                >
                  <span className="home-sidebar-subitem-label">{group.label}</span>
                  <span className="home-sidebar-count">{group.count}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ))}
      </div>
      <p className="home-sidebar-version">kinet {APP_VERSION}</p>
    </nav>
    <div key={tab} ref={contentRef} className={`projects-page-content home-tab-body${selecting ? " is-selecting" : ""}`}>
      {tab === "templates" ? <TemplatesView busy={busy} onUse={onUseTemplate} filter={filter} onFilter={setFilter} searchRef={searchInput} /> : <>
      <div className="projects-page-heading">
        <h1>Projects <span>{records.length}</span></h1>
        <div className="projects-page-actions">
          <Button className="projects-import" variant="secondary" size="lg" disabled={busy} onClick={onImport}><Icon name="folder" />Import project</Button>
          <Button className="projects-new" variant="primary" size="lg" disabled={busy} onClick={onNew}><Icon name="plus" />New project</Button>
        </div>
      </div>
      <div className="projects-storage">
        <div className="projects-storage-heading">
          <span data-tooltip={`${Math.round(percentage)}% of local storage`}>{usedMB} MB of {limitMB} MB used</span>
          {percentage >= 80 && <StorageWarning />}
        </div>
        <progress max="100" value={percentage} aria-label="Local project storage used" />
        <p className="projects-storage-note text-helper">Saved in this browser only. Use Save in the editor to keep a backup file.</p>
      </div>
      {error && <div className="projects-notice" role="alert"><span>{error}</span><IconButton name="close" label="Dismiss warning" onClick={onDismissError} /></div>}
      {records.length === 0 ? <div className="projects-empty"><EmptyIcon name="folder" /><h2>Your projects belong here</h2><p>Create a project or import a project file to get started.</p><Button variant="primary" size="lg" disabled={busy} onClick={onNew}><Icon name="plus" />Create project</Button></div> :
        <div className="projects-grid">{sorted.map((record) => <article className={`project-library-card${isSelected(record.id) ? " is-selected" : ""}`} key={record.id} data-project-id={record.id}>
          {/* While selecting, a click selects the card instead of opening it. */}
          <button className="project-library-open" disabled={busy}
            onClick={(e) => (selecting || e.shiftKey || e.metaKey || e.ctrlKey ? toggle(record.id) : onOpen(record.id))}
            aria-label={selecting ? `${isSelected(record.id) ? "Deselect" : "Select"} ${record.project.name}` : `Open ${record.project.name}`}>
            <Preview project={record.project} />
            <span className="project-library-name">{record.project.name || "Untitled showcase"}</span>
          </button>
          {selecting && <button type="button" role="checkbox" className="project-checkbox"
            aria-checked={isSelected(record.id)} aria-label={`Select ${record.project.name}`}
            onClick={() => toggle(record.id)}><span><Icon name="selectionCheck" size="var(--icon-size-small)" /></span></button>}
          <div className="project-library-meta"><span className="project-library-details"><span>{megabytes(record.bytes)} MB</span><span aria-hidden="true">·</span><time dateTime={new Date(record.updatedAt).toISOString()}>{edited(record.updatedAt)}</time></span>
            {record.id === currentId && <span className="project-current">Current</span>}
            <details className="project-card-menu">
              <summary aria-label={`Actions for ${record.project.name}`}><Icon name="dotsHorizontal" /></summary>
              <div className="project-menu-items" onClick={(e) => { e.currentTarget.closest("details").open = false; }}>
                <Button onClick={() => toggle(record.id)}><Icon name="selectionCheck" />{isSelected(record.id) ? "Deselect" : "Select"}</Button>
                <Button disabled={busy} onClick={() => begin("rename", record)}><Icon name="edit" />Rename</Button>
                <Button disabled={busy} onClick={() => onDuplicate(record.id)}><Icon name="copy" />Duplicate</Button>
                <Button onClick={() => begin("download", record)}><Icon name="save" />Download project file</Button>
                <Button disabled={busy} onClick={() => beginDelete([record])}><Icon name="trash" />Delete</Button>
              </div>
            </details>
          </div>
        </article>)}</div>}
      <div ref={boxRef} className="projects-drag-box" hidden aria-hidden="true" />
      </>}
    </div>
    {selecting && <div className="projects-selection-bar" role="toolbar" aria-label="Selected projects">
      <span className="projects-selection-count" role="status">{selected.length} selected</span>
      <Button variant="secondary" disabled={savingFiles} onClick={saveSelected}><Icon name="save" />{selected.length === 1 ? "Save file" : "Save files"}</Button>
      <Button className="projects-selection-delete" variant="secondary" disabled={busy} onClick={() => beginDelete(selected)}><Icon name="trash" />Delete</Button>
      <IconButton name="close" label="Clear selection" onClick={clear} />
    </div>}
    </div>
    {action && <Modal className="project-action-dialog" title={deleting.length > 1 ? `Delete ${deleting.length} projects?` : action.type === "delete" ? "Delete project?" : action.type === "download" ? "Save project file?" : "Rename project"} closeDisabled={working} onClose={() => setAction(null)}>
      {deleting.length > 1 ? <p className="modal-description">Delete these {deleting.length} projects from this browser? This cannot be undone. Save their project files first if you want to keep a backup.</p> : action.type === "delete" ? <p className="modal-description">Delete “{deleting[0].project.name}” from this browser? This cannot be undone. Download a project file first if you want to keep a backup.</p> : action.type === "download" ? <p className="modal-description">Download “{action.record.project.name}” with its images and settings so you can open it later.</p> :
        <label className="project-rename-label modal-label">Project name<input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !working) confirm(); }} /></label>}
      {actionError && <p className="error" role="alert">{actionError}</p>}
      <div className="modal-actions"><Button variant="secondary" size="lg" disabled={working} onClick={() => setAction(null)}>Cancel</Button><Button variant="primary" size="lg" disabled={working} onClick={confirm}>{deleting.length > 1 ? `Delete ${deleting.length} projects` : action.type === "delete" ? "Delete project" : action.type === "download" ? "Save project file" : "Save name"}</Button></div>
    </Modal>}
  </main>;
}
