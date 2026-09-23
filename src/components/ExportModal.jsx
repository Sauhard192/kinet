import React, { useEffect, useRef, useState } from "react";
import Modal from "./Modal.jsx";
import Icon from "./Icon.jsx";
import { download, exportVideo } from "../engine/export.js";
import {
  EXPORT_STORAGE_KEY,
  exportDefaults,
  validExportSettings,
  resolutions,
  exportDimensions,
  exportSummary,
  fileSize,
  videoTime,
} from "../engine/exportSettings.js";
function savedOptions() {
  try {
    return validExportSettings(
      JSON.parse(localStorage.getItem(EXPORT_STORAGE_KEY)),
    );
  } catch {
    return { ...exportDefaults };
  }
}
function Options({ label, items, value, onChange }) {
  return (
    <fieldset className="export-options">
      <legend>{label}</legend>
      <div className="export-option-row">
        {items.map((item) => (
          <button
            type="button"
            key={item.value}
            aria-pressed={value === item.value}
            onClick={() => onChange(item.value)}
          >
            <span>{item.label}</span>
            {item.detail && <small>{item.detail}</small>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
export default function ExportModal({ project, onClose, onStart }) {
  const [options, setOptions] = useState(savedOptions),
    [progress, setProgress] = useState(null),
    [result, setResult] = useState(null),
    [error, setError] = useState("");
  const controller = useRef(null),
    active = useRef(false);
  const summary = exportSummary(project, options),
    busy = progress !== null;
  useEffect(() => () => controller.current?.abort(), []);
  const choose = (key, value) => {
    const next = { ...options, [key]: value };
    setOptions(next);
    setError("");
    try {
      localStorage.setItem(EXPORT_STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };
  const start = async () => {
    if (active.current) return;
    active.current = true;
    setError("");
    setResult(null);
    setProgress({ stage: "Preparing your reel", value: 0 });
    onStart();
    controller.current = new AbortController();
    const snapshot = structuredClone(project),
      settings = { ...options };
    const name = `${(project.name.trim() || "showcase").replace(/[\/\\:*?"<>|]/g, "-")}.${settings.format.toLowerCase()}`;
    try {
      const blob = await exportVideo(
        snapshot,
        settings,
        setProgress,
        controller.current.signal,
      );
      controller.current.signal.throwIfAborted();
      download(blob, name);
      setResult({ blob, name, summary: exportSummary(snapshot, settings) });
    } catch (e) {
      if (!controller.current.signal.aborted)
        setError(e.message || "Export failed. Please try again.");
    } finally {
      active.current = false;
      setProgress(null);
    }
  };
  const shown = result?.summary || summary;
  return (
    <Modal
      title={
        result
          ? "Export complete"
          : busy
            ? "Exporting your reel"
            : "Export video"
      }
      className="export-dialog"
      closeDisabled={busy}
      onClose={() => {
        if (!active.current) onClose();
      }}
    >
      {!busy && !result && (
        <>
          <Options
            label="Format"
            value={options.format}
            onChange={(v) => choose("format", v)}
            items={["MP4", "WebM"].map((v) => ({ value: v, label: v }))}
          />
          <Options
            label="Resolution"
            value={options.resolution}
            onChange={(v) => choose("resolution", v)}
            items={resolutions.map(([value, label]) => {
              const d = exportDimensions(project.ratio, value);
              return { value, label, detail: `${d.width} × ${d.height} px` };
            })}
          />
          <div className="export-paired">
            <Options
              label="Frame rate"
              value={options.fps}
              onChange={(v) => choose("fps", v)}
              items={[30, 60].map((value) => ({
                value,
                label: `${value} fps`,
              }))}
            />
            <Options
              label="Loops"
              value={options.loops}
              onChange={(v) => choose("loops", v)}
              items={[1, 2, 3, 4].map((value) => ({
                value,
                label: `${value}×`,
              }))}
            />
          </div>
        </>
      )}
      {busy && (
        <div className="export-status" role="status" aria-live="polite">
          <div className="export-status-heading">
            <strong>{progress.stage}</strong>
            <span>{Math.min(99, Math.round(progress.value * 100))}%</span>
          </div>
          <progress
            aria-label="Export progress"
            value={progress.value}
            max="1"
          />
          <p>Keep this tab visible while your video renders.</p>
        </div>
      )}
      {result && (
        <div className="export-complete" role="status">
          <span className="export-check" aria-hidden="true">
            ✓
          </span>
          <p>Your showcase reel has been downloaded.</p>
        </div>
      )}
      <dl className="export-details">
        <div>
          <dt>Resolution</dt>
          <dd>
            {shown.width} × {shown.height} px
          </dd>
        </div>
        <div>
          <dt>Video</dt>
          <dd>
            {shown.format} · {shown.fps} fps · {videoTime(shown.duration)}
          </dd>
        </div>
        <div>
          <dt>{result ? "File size" : "Estimated size"}</dt>
          <dd>
            {result
              ? fileSize(result.blob.size)
              : `≈ ${fileSize(shown.estimatedBytes)}`}
          </dd>
        </div>
      </dl>
      {!busy && !result && summary.emptySlots > 0 && (
        <div className="export-warning" role="note">
          <strong>
            {summary.emptySlots} image{" "}
            {summary.emptySlots === 1 ? "slot is" : "slots are"} empty.
          </strong>{" "}
          Placeholder images will appear in your export.
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {busy ? (
        <button
          type="button"
          className="subtle-button full large"
          onClick={() => {
            setProgress((p) => ({ ...p, stage: "Cancelling export" }));
            controller.current?.abort();
          }}
        >
          Cancel export
        </button>
      ) : result ? (
        <div className="export-actions">
          <button
            type="button"
            className="subtle-button"
            onClick={() => {
              setResult(null);
              setError("");
            }}
          >
            Export again
          </button>
          <button
            type="button"
            className="primary large"
            onClick={() => download(result.blob, result.name)}
          >
            <Icon name="download" />
            Download again
          </button>
        </div>
      ) : (
        <div className="export-actions">
          <button type="button" className="subtle-button" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="primary large" onClick={start}>
            <Icon name="download" />
            Export video
          </button>
        </div>
      )}
    </Modal>
  );
}
