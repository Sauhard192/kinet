import {
  Output, BufferTarget, CanvasSource, Mp4OutputFormat, WebMOutputFormat,
  Quality, canEncodeVideo,
} from "mediabunny";
import { draw } from "./renderEngine.js";

// Bound waits on browser encoders, including drivers that stop responding.
function waitFor(operation, signal, milliseconds = 30000) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      if (error) reject(error);
      else resolve(value);
    };
    const abort = () => finish(signal.reason || new DOMException("Export cancelled", "AbortError"));
    const timer = setTimeout(() => finish(new Error("Native video encoder stopped responding.")), milliseconds);
    signal?.addEventListener("abort", abort, { once: true });
    Promise.resolve(operation).then((value) => finish(null, value), (error) => finish(error));
    if (signal?.aborted) abort();
  });
}

export async function nativeExportConfig(summary, signal) {
  if (typeof globalThis.VideoEncoder !== "function" || typeof globalThis.VideoFrame !== "function") return null;
  // Native rate control is not equivalent to x264 CRF. Use a generous variable
  // bitrate as an initial quality target; validate against the approved FFmpeg output.
  const quality = new Quality({ bitrate: summary.nativeBitrate, bitrateMode: "variable" });
  const common = { quality, latencyMode: "quality", alpha: "discard" };
  const codecs = summary.format === "MP4" ? ["avc"] : ["vp9", "vp8"];
  for (const hardwareAcceleration of ["prefer-hardware", "no-preference"]) {
    for (const codec of codecs) {
      signal?.throwIfAborted();
      const config = { ...common, codec, hardwareAcceleration };
      try {
        if (await waitFor(canEncodeVideo(codec, {
          ...config, width: summary.width, height: summary.height, frameRate: summary.fps,
        }), signal, 5000)) return config;
      } catch (error) {
        signal?.throwIfAborted();
        // Another codec/preference or the FFmpeg fallback may still work.
      }
    }
  }
  return null;
}

export async function renderNativeVideo(project, summary, config, onProgress, signal) {
  signal?.throwIfAborted();
  const canvas = document.createElement("canvas");
  canvas.width = summary.width;
  canvas.height = summary.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not create the export canvas.");
  const mp4 = summary.format === "MP4";
  const target = new BufferTarget();
  const output = new Output({ target,
    format: mp4 ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(),
  });
  let packets = 0, finished = false;
  const source = new CanvasSource(canvas, { ...config, keyFrameInterval: 2,
    onEncodedPacket: () => { packets++; },
  });
  output.addVideoTrack(source, { frameRate: summary.fps });
  const total = Math.ceil(summary.duration * summary.fps);
  let lastYield = performance.now();
  try {
    await waitFor(output.start(), signal);
    for (let index = 0; index < total; index++) {
      signal?.throwIfAborted();
      const timestamp = index / summary.fps;
      draw(ctx, summary.width, summary.height, project, timestamp % project.duration, { supersample: 2 });
      // Await backpressure so raw frames cannot accumulate without a bound.
      await waitFor(source.add(timestamp, Math.min(1 / summary.fps, summary.duration - timestamp)), signal);
      if (performance.now() - lastYield >= 50 || index === total - 1) {
        onProgress({ stage: "Rendering video", value: (index + 1) / total * 0.95 });
        await new Promise((resolve) => setTimeout(resolve, 0));
        lastYield = performance.now();
      }
    }
    source.close();
    onProgress({ stage: "Finishing video", value: 0.97 });
    await waitFor(output.finalize(), signal, 60000);
    signal?.throwIfAborted();
    if (packets !== total || !target.buffer?.byteLength)
      throw new Error(`Native export was incomplete (${packets}/${total} frames).`);
    finished = true;
    return new Blob([target.buffer], { type: mp4 ? "video/mp4" : "video/webm" });
  } finally {
    if (!finished) {
      // Cancellation must not prevent the outer exporter from reporting failure.
      await waitFor(output.cancel(), undefined, 2000).catch(() => {});
    }
    canvas.width = canvas.height = 0;
  }
}
