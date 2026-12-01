import coreURL from "@ffmpeg/core?url";
import wasmURL from "@ffmpeg/core/wasm?url";

// Keep the worker outside Vite module transforms in development and production.
export async function loadEncoder(ffmpeg, signal) {
  signal?.throwIfAborted();
  const classWorkerURL = new URL(`${import.meta.env.BASE_URL}assets/encoder/worker.js`, window.location.href).href;
  let timer;
  try {
    await Promise.race([
      ffmpeg.load({ classWorkerURL, coreURL, wasmURL }, { signal }),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error("The video encoder took too long to load. Please retry the export or reload the page."));
        }, 60000);
      }),
    ]);
    signal?.throwIfAborted();
  } catch (error) {
    ffmpeg.terminate();
    signal?.throwIfAborted();
    throw error instanceof Error
      ? error
      : new Error(typeof error === "string" ? error : "Could not load the video encoder. Please reload the page and try again.");
  } finally {
    clearTimeout(timer);
  }
}
