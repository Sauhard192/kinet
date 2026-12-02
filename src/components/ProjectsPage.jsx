import React, { useEffect, useRef, useState } from "react";
import Button from "./Button.jsx";
import Brand from "./Brand.jsx";
import Modal from "./Modal.jsx";
import Icon, { IconButton } from "./Icon.jsx";
import { ratios } from "../engine/model.js";
import { prepareMedia } from "../engine/renderer.js";
import { draw, prepareRenderer } from "../engine/renderEngine.js";
import { PROJECT_STORAGE_LIMIT } from "../engine/projectLibrary.js";

function StorageWarning() {
  return <span className="storage-warning">
    <IconButton name="alert" label="Storage nearly full"
      title="Storage nearly full. Back up and delete unused projects." />
  </span>;
}

function Preview({ project }) {
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    Promise.all([prepareMedia(project), prepareRenderer(project)]).then(() => {
      if (cancelled) return;
      const canvas = ref.current, ratio = ratios[project.ratio] || 1;
      canvas.width = Math.round(480 * Math.min(ratio, 1));
      canvas.height = Math.round(480 / Math.max(ratio, 1));
      draw(canvas.getContext("2d"), canvas.width, canvas.height, project, Math.min(2, project.duration / 2));
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [project]);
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
export default function ProjectsPage({ records, currentId, busy, error, onDismissError, onNew, onImport, onOpen, onRename, onDuplicate, onDelete, onDownload }) {
  const [action, setAction] = useState(null), [name, setName] = useState("");
  const [working, setWorking] = useState(false), [actionError, setActionError] = useState("");
  const pageRef = useRef(null);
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
      if (action.type === "delete") await onDelete(action.record.id);
      else if (action.type === "download") { if (!await onDownload(action.record.project)) return; }
      else await onRename(action.record.id, name.trim() || "Untitled showcase");
      setAction(null);
    } catch (err) { setActionError(err.message); }
    finally { setWorking(false); }
  };
  const begin = (type, record) => { setAction({ type, record }); setName(record.project.name); setActionError(""); };
  return <main className="projects-page" ref={pageRef}>
    <header className="topbar projects-page-topbar"><Brand /></header>
    <div className="projects-page-content">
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
      {records.length === 0 ? <div className="projects-empty"><h2>Your projects belong here</h2><p>Create a project or import a project file to get started.</p><Button variant="primary" size="lg" disabled={busy} onClick={onNew}><Icon name="plus" />Create project</Button></div> :
        <div className="projects-grid">{sorted.map((record) => <article className="project-library-card" key={record.id}>
          <button className="project-library-open" disabled={busy} onClick={() => onOpen(record.id)} aria-label={`Open ${record.project.name}`}>
            <Preview project={record.project} />
            <span className="project-library-name">{record.project.name || "Untitled showcase"}</span>
          </button>
          <div className="project-library-meta"><span className="project-library-details"><span>{megabytes(record.bytes)} MB</span><span aria-hidden="true">·</span><time dateTime={new Date(record.updatedAt).toISOString()}>{edited(record.updatedAt)}</time></span>
            {record.id === currentId && <span className="project-current">Current</span>}
            <details className="project-card-menu">
              <summary aria-label={`Actions for ${record.project.name}`}><Icon name="dotsHorizontal" /></summary>
              <div className="project-menu-items" onClick={(e) => { e.currentTarget.closest("details").open = false; }}>
                <Button disabled={busy} onClick={() => begin("rename", record)}><Icon name="edit" />Rename</Button>
                <Button disabled={busy} onClick={() => onDuplicate(record.id)}><Icon name="copy" />Duplicate</Button>
                <Button onClick={() => begin("download", record)}><Icon name="save" />Download project file</Button>
                <Button disabled={busy} onClick={() => begin("delete", record)}><Icon name="trash" />Delete</Button>
              </div>
            </details>
          </div>
        </article>)}</div>}
    </div>
    {action && <Modal className="project-action-dialog" title={action.type === "delete" ? "Delete project?" : action.type === "download" ? "Save project file?" : "Rename project"} closeDisabled={working} onClose={() => setAction(null)}>
      {action.type === "delete" ? <p className="modal-description">Delete “{action.record.project.name}” from this browser? This cannot be undone. Download a project file first if you want to keep a backup.</p> : action.type === "download" ? <p className="modal-description">Download “{action.record.project.name}” with its images and settings so you can open it later.</p> :
        <label className="project-rename-label modal-label">Project name<input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !working) confirm(); }} /></label>}
      {actionError && <p className="error" role="alert">{actionError}</p>}
      <div className="modal-actions"><Button variant="secondary" size="lg" disabled={working} onClick={() => setAction(null)}>Cancel</Button><Button variant="primary" size="lg" disabled={working} onClick={confirm}>{action.type === "delete" ? "Delete project" : action.type === "download" ? "Save project file" : "Save name"}</Button></div>
    </Modal>}
  </main>;
}
