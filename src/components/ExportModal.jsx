import Button from "./Button.jsx";
import { chooseSaveFile, writeSaveFile } from "../engine/saveFile.js";
import React, { useEffect, useRef, useState } from "react";
import Modal from "./Modal.jsx";
import { SegmentedControl } from "./UI.jsx";
import { exportVideo } from "../engine/export.js";
import {
  EXPORT_STORAGE_KEY,
  exportDefaults,
  validExportSettings,
  resolutions,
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
      <SegmentedControl label={label} items={items} value={value} onChange={onChange} />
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
    setProgress({ stage: "Choose where to save", value: 0 });
    controller.current = new AbortController();
    const snapshot = structuredClone(project),
      settings = { ...options };
    const name = `${(project.name.trim() || "showcase").replace(/[\/\\:*?"<>|]/g, "-")}.${settings.format.toLowerCase()}`;
    try {
      const destination = await chooseSaveFile(name, settings.format === "MP4" ? "video/mp4" : "video/webm", `.${settings.format.toLowerCase()}`);
      controller.current.signal.throwIfAborted();
      onStart();
      const blob = await exportVideo(
        snapshot,
        settings,
        setProgress,
        controller.current.signal,
      );
      controller.current.signal.throwIfAborted();
      setProgress({ stage: "Saving your video", value: 0.99 });
      await writeSaveFile(destination, blob, name);
      setResult({ blob, name, summary: exportSummary(snapshot, settings) });
    } catch (e) {
      if (!controller.current.signal.aborted && e?.name !== "AbortError")
        setError(e?.message || (typeof e === "string" && e) || "Export failed. Please try again.");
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
          ? "Video Export Completed!"
          : busy
            ? "Exporting your reel"
            : "Export Video"
      }
      className={`export-dialog${result ? " export-dialog--success" : ""}`}
      hideHeader={!!result}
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
            items={resolutions.map(([value, label]) => ({ value, label }))}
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
          <img
            className="export-success-image"
            src={`${import.meta.env.BASE_URL}assets/images/success-modal-image.png`}
            alt=""
          />
          <h2 className="text-heading">Video Export Completed!</h2>
          <p>Your showcase reel has been saved.</p>
        </div>
      )}
      <dl className="export-details" aria-label="Export summary">
        <div><dt className="sr-only">Resolution</dt><dd>{shown.width} × {shown.height} px</dd></div>
        <div><dt className="sr-only">Format</dt><dd>{shown.format}</dd></div>
        <div><dt className="sr-only">Frame rate</dt><dd>{shown.fps} fps</dd></div>
        <div><dt className="sr-only">Duration</dt><dd>{videoTime(shown.duration)}</dd></div>
        <div><dt className="sr-only">{result ? "File size" : "Estimated size"}</dt>
          <dd>{result ? fileSize(result.blob.size) : `≈ ${fileSize(shown.estimatedBytes)}`}</dd>
        </div>
      </dl>
      {!busy && !result && summary.emptySlots > 0 && (
        <div className="export-warning" role="note">
          <strong>
            {summary.emptySlots} image{" "}
            {summary.emptySlots === 1 ? "slot is" : "slots are"} empty.
          </strong>{" "}
          {project.placeholders === false ? "They will appear as grey cards in your export." : "Sample images will appear in your export."}
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {busy ? (
        <Button
          type="button"
          variant="secondary" size="lg" className="subtle-button full"
          onClick={() => {
            setProgress((p) => ({ ...p, stage: "Cancelling export" }));
            controller.current?.abort();
          }}
        >
          Cancel export
        </Button>
      ) : result ? (
        <div className="export-success-actions">
          <Button variant="primary" size="lg" onClick={onClose}>OK</Button>
        </div>
      ) : (
        <div className="export-actions">
          <Button type="button" variant="secondary" size="lg" className="export-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="button" size="lg" onClick={start}>
            Export Video
          </Button>
        </div>
      )}
    </Modal>
  );
}
