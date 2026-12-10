import { FFmpeg } from "@ffmpeg/ffmpeg";
import { loadEncoder } from "./loadEncoder.js";
import { draw } from "./renderEngine.js";

// Encode fixed animation timestamps, rather than recording the browser's wall clock.
// Small batches bound the uncompressed frame memory even for long, high-resolution exports.
export async function renderVideo(project, summary, onProgress, signal) {
  let ffmpeg = new FFmpeg();
  const abort = () => ffmpeg.terminate();
  signal?.addEventListener("abort", abort, { once: true });
  const canvas = document.createElement("canvas");
  canvas.width = summary.width;
  canvas.height = summary.height;
  const ctx = canvas.getContext("2d");
  const total = Math.ceil(summary.duration * summary.fps);
  const batchSize = Math.max(1, Math.min(30,
    Math.floor(64 * 1024 * 1024 / (summary.width * summary.height * 4))));
  const mp4 = summary.format === "MP4";
  const extension = mp4 ? "mp4" : "webm";
  const segments = [];
  const started = performance.now();
  const logs = [];
  let encoderGeneration = 1, batchesInEncoder = 0, segmentBytes = 0;
  const maxBatchesPerEncoder = 16;
  let step = "loading encoder", frameNumber = 0, batchNumber = 0, batchPngBytes = 0;
  const recordLog = ({ type, message }) => {
    logs.push({ seconds: Number(((performance.now() - started) / 1000).toFixed(2)),
      type, message: String(message).slice(0, 2000) });
    if (logs.length > 60) logs.shift();
  };
  ffmpeg.on("log", recordLog);
  const replaceEncoder = async () => {
    signal?.throwIfAborted();
    ffmpeg.off("log", recordLog);
    ffmpeg.terminate();
    ffmpeg = new FFmpeg();
    encoderGeneration++;
    batchesInEncoder = 0;
    ffmpeg.on("log", recordLog);
    await loadEncoder(ffmpeg, signal);
    signal?.throwIfAborted();
  };
  try {
    signal?.throwIfAborted();
    onProgress({ stage: "Loading video encoder", value: 0 });
    await loadEncoder(ffmpeg, signal);
    signal?.throwIfAborted();
    for (let first = 0; first < total; first += batchSize) {
      const count = Math.min(batchSize, total - first);
      batchNumber = segments.length + 1;
      batchPngBytes = 0;
      if (batchesInEncoder >= maxBatchesPerEncoder) {
        step = "refreshing encoder";
        await replaceEncoder();
      }
      for (let offset = 0; offset < count; offset++) {
        signal?.throwIfAborted();
        step = "rendering frame";
        frameNumber = first + offset + 1;
        draw(ctx, canvas.width, canvas.height, project,
          ((first + offset) / summary.fps) % project.duration, { supersample: 2 });
        step = "creating frame image";
        const image = await new Promise((resolve, reject) =>
          canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not render a video frame.")), "image/png"));
        signal?.throwIfAborted();
        step = "copying frame to encoder";
        batchPngBytes += image.size;
        await ffmpeg.writeFile(`frame-${offset}.png`, new Uint8Array(await image.arrayBuffer()));
        onProgress({ stage: "Rendering video", value: (first + offset + 1) / total * 0.9 });
      }
      const name = `segment-${segments.length}.${extension}`;
      const codec = mp4
        ? ["-c:v", "libx264", "-preset", "veryfast", "-video_track_timescale", "60000"]
        : ["-c:v", "libvpx", "-deadline", "realtime", "-cpu-used", "8"];
      step = "encoding batch";
      const batchArgs = [
        "-framerate", String(summary.fps), "-start_number", "0", "-i", "frame-%d.png",
        "-frames:v", String(count), "-an", ...codec, "-pix_fmt", "yuv420p",
        ...(mp4 ? ["-crf", "18"] : ["-b:v", String(summary.bitrate)]), name,
      ];
      const code = await ffmpeg.exec(batchArgs);
      signal?.throwIfAborted();
      if (code !== 0) throw new Error("Video encoding failed. Try a lower resolution.");
      step = "saving encoded batch";
      const encoded = await ffmpeg.readFile(name);
      signal?.throwIfAborted();
      if (!encoded.length) throw new Error("Encoded batch was empty.");
      // Blobs keep completed output outside the worker's WASM filesystem.
      const blob = new Blob([encoded]);
      segments.push({ name, duration: count / summary.fps, blob });
      segmentBytes += blob.size;
      await ffmpeg.deleteFile(name);
      batchesInEncoder++;
      step = "releasing batch images";
      for (let offset = 0; offset < count; offset++) await ffmpeg.deleteFile(`frame-${offset}.png`);
    }
    onProgress({ stage: "Finishing video", value: 0.95 });
    step = "loading assembly encoder";
    await replaceEncoder();
    step = "copying encoded segments";
    for (const segment of segments) {
      signal?.throwIfAborted();
      await ffmpeg.writeFile(segment.name, new Uint8Array(await segment.blob.arrayBuffer()));
      segment.blob = null;
    }
    step = "preparing video assembly";
    await ffmpeg.writeFile("segments.txt", new TextEncoder().encode(
      segments.map(({ name, duration }) => `file '${name}'\nduration ${duration}\n`).join("")));
    const output = `output.${extension}`;
    step = "assembling video";
    const code = await ffmpeg.exec([
      "-f", "concat", "-safe", "0", "-i", "segments.txt", "-c", "copy",
      "-t", String(summary.duration), ...(mp4 ? ["-movflags", "+faststart"] : []), output,
    ]);
    signal?.throwIfAborted();
    if (code !== 0) throw new Error("Could not finish the video. Try a lower resolution.");
    step = "reading finished video";
    const data = await ffmpeg.readFile(output);
    signal?.throwIfAborted();
    step = "creating video file";
    return new Blob([data], { type: mp4 ? "video/mp4" : "video/webm" });
  } catch (error) {
    if (signal?.aborted || error?.name === "AbortError") throw error;
    const reason = error?.message || String(error);
    const report = {
      step, reason, frameNumber, totalFrames: total, batchNumber, batchSize,
      completedSegments: segments.length, batchPngBytes, segmentBytes,
      encoderGeneration, batchesInEncoder, maxBatchesPerEncoder,
      elapsedSeconds: Number(((performance.now() - started) / 1000).toFixed(2)),
      settings: { format: summary.format, width: summary.width, height: summary.height,
        fps: summary.fps, duration: summary.duration, loops: summary.loops,
        ...(mp4 ? { preset: "veryfast", crf: 18 } : { bitrate: summary.bitrate }) },
      template: project.template, cardCount: project.count,
      // Encoded image bytes above are not a measurement of total process or WASM memory.
      encoderLogs: logs.slice(),
    };
    console.error("Kinet export diagnostic", JSON.stringify(report, null, 2));
    throw new Error(`Export failed while ${step}${batchNumber ? ` (batch ${batchNumber}, frame ${frameNumber}/${total})` : ""}: ${reason}`, { cause: error });
  } finally {
    ffmpeg.off("log", recordLog);
    signal?.removeEventListener("abort", abort);
    ffmpeg.terminate();
    segments.length = 0;
    canvas.width = canvas.height = 0;
  }
}
