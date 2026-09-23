import { FFmpeg } from "@ffmpeg/ffmpeg";
import coreURL from "@ffmpeg/core?url";
import wasmURL from "@ffmpeg/core/wasm?url";

// Same-origin, lazily loaded conversion. No uploaded media leaves the device.
export async function convertToMP4(blob, summary, onProgress, signal) {
  const ffmpeg = new FFmpeg();
  const abort = () => ffmpeg.terminate();
  signal?.addEventListener("abort", abort, { once: true });
  try {
    signal?.throwIfAborted();
    onProgress({ stage: "Preparing MP4 conversion", value: 0.75 });
    await ffmpeg.load({ coreURL, wasmURL });
    signal?.throwIfAborted();
    await ffmpeg.writeFile(
      "input.webm",
      new Uint8Array(await blob.arrayBuffer()),
    );
    ffmpeg.on("progress", ({ progress }) =>
      onProgress({
        stage: "Converting to MP4",
        value: 0.75 + Math.max(0, Math.min(1, progress)) * 0.24,
      }),
    );
    const code = await ffmpeg.exec([
      "-i",
      "input.webm",
      "-an",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-pix_fmt",
      "yuv420p",
      "-r",
      String(summary.fps),
      "-b:v",
      String(summary.bitrate),
      "-t",
      String(summary.duration),
      "-movflags",
      "+faststart",
      "output.mp4",
    ]);
    if (code !== 0)
      throw Error("MP4 conversion failed. Try WebM or a lower resolution.");
    const data = await ffmpeg.readFile("output.mp4");
    signal?.throwIfAborted();
    return new Blob([data], { type: "video/mp4" });
  } finally {
    signal?.removeEventListener("abort", abort);
    ffmpeg.terminate();
  }
}
