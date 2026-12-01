import { prepareMedia } from "./renderer.js";
import { prepareRenderer } from "./renderEngine.js";
import { exportSummary } from "./exportSettings.js";
export function download(blob, name) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export async function exportVideo(project, options, onProgress = () => {}, signal) {
  signal?.throwIfAborted();
  const summary = exportSummary(project, options);
  onProgress({ stage: "Preparing your reel", value: 0 });
  await Promise.all([prepareRenderer(project), prepareMedia(project)]);
  signal?.throwIfAborted();
  const started = performance.now();
  let fallbackReason = "Native encoding is unavailable for these settings.";
  try {
    onProgress({ stage: "Preparing video encoder", value: 0 });
    const { nativeExportConfig, renderNativeVideo } = await import("./nativeExport.js");
    const config = await nativeExportConfig(summary, signal);
    signal?.throwIfAborted();
    if (config) {
      const blob = await renderNativeVideo(project, summary, config, onProgress, signal);
      signal?.throwIfAborted();
      console.info("Kinet export completed", { path: "native", codec: config.codec,
        hardwarePreference: config.hardwareAcceleration,
        width: summary.width, height: summary.height, fps: summary.fps,
        duration: summary.duration, bytes: blob.size,
        elapsedSeconds: (performance.now() - started) / 1000 });
      return blob;
    }
  } catch (error) {
    signal?.throwIfAborted();
    if (error?.name === "AbortError") throw error;
    fallbackReason = error?.message || String(error);
  }
  signal?.throwIfAborted();
  console.info("Kinet export fallback", { path: "ffmpeg", reason: fallbackReason });
  onProgress({ stage: "Preparing compatible export", value: 0 });
  const { renderVideo } = await import("./renderVideo.js");
  signal?.throwIfAborted();
  const blob = await renderVideo(project, summary, onProgress, signal);
  console.info("Kinet export completed", { path: "ffmpeg", bytes: blob.size,
    elapsedSeconds: (performance.now() - started) / 1000 });
  return blob;
}
