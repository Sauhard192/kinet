import { prepareMedia } from "./renderer.js";
import { draw as render, prepareRenderer } from "./renderEngine.js";
import { exportSummary, recordingType } from "./exportSettings.js";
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
export async function exportVideo(
  project,
  options,
  onProgress = () => {},
  signal,
) {
  signal?.throwIfAborted();
  if (!globalThis.MediaRecorder)
    throw Error(
      "Video recording is unavailable in this browser. Try Chrome or Safari.",
    );
  const summary = exportSummary(project, options);
  const mode = recordingType(summary.format, (t) =>
    MediaRecorder.isTypeSupported(t),
  );
  onProgress({ stage: "Preparing your reel", value: 0 });
  await Promise.all([prepareRenderer(project), prepareMedia(project)]);
  signal?.throwIfAborted();
  const blob = await record(project, summary, mode, onProgress, signal);
  signal?.throwIfAborted();
  if (mode.convert) {
    const { convertToMP4 } = await import("./convertVideo.js");
    return convertToMP4(blob, summary, onProgress, signal);
  }
  return blob;
}
function record(project, summary, mode, onProgress, signal) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement("canvas");
    canvas.width = summary.width;
    canvas.height = summary.height;
    const ctx = canvas.getContext("2d");
    let recorder,
      stream,
      frame,
      timer,
      settled = false,
      start,
      lastFrame = -1;
    const clean = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      stream?.getTracks().forEach((track) => track.stop());
    };
    const fail = (error) => {
      if (settled) return;
      settled = true;
      clean();
      if (recorder && recorder.state !== "inactive") recorder.stop();
      reject(error);
    };
    const abort = () =>
      fail(new DOMException("Export cancelled.", "AbortError"));
    try {
      signal?.throwIfAborted();
      render(ctx, canvas.width, canvas.height, project, 0);
      stream = canvas.captureStream(summary.fps);
      recorder = new MediaRecorder(stream, {
        mimeType: mode.mimeType,
        videoBitsPerSecond: summary.bitrate,
      });
      const chunks = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onerror = () =>
        fail(
          Error(
            "The browser could not record this video. Try a lower resolution or WebM.",
          ),
        );
      recorder.onstop = () => {
        if (settled) return;
        settled = true;
        clean();
        const result = new Blob(chunks, {
          type:
            mode.convert || summary.format === "WebM"
              ? "video/webm"
              : "video/mp4",
        });
        result.size
          ? resolve(result)
          : reject(Error("The recording was empty. Please try again."));
      };
      signal?.addEventListener("abort", abort, { once: true });
      recorder.start(1000);
      start = performance.now();
      timer = setTimeout(() => {
        cancelAnimationFrame(frame);
        onProgress({
          stage: "Finishing video",
          value: mode.convert ? 0.75 : 0.99,
        });
        if (recorder.state !== "inactive") recorder.stop();
      }, summary.duration * 1000);
      const tick = (now) => {
        if (settled || recorder.state === "inactive") return;
        const elapsed = Math.min((now - start) / 1000, summary.duration),
          index = Math.floor(elapsed * summary.fps);
        try {
          if (index !== lastFrame) {
            render(
              ctx,
              canvas.width,
              canvas.height,
              project,
              (index / summary.fps) % project.duration,
            );
            lastFrame = index;
          }
          onProgress({
            stage: "Rendering video",
            value: (elapsed / summary.duration) * (mode.convert ? 0.75 : 0.98),
          });
          frame = requestAnimationFrame(tick);
        } catch (error) {
          fail(error);
        }
      };
      frame = requestAnimationFrame(tick);
    } catch (error) {
      fail(error);
    }
  });
}
