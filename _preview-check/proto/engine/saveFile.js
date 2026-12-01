import { download } from "./export.js";

// Call directly from a user gesture, before rendering or other asynchronous work.
export async function chooseSaveFile(name, mime, extension) {
  if (typeof window.showSaveFilePicker !== "function") return null;
  return window.showSaveFilePicker({
    suggestedName: name,
    types: [{ description: extension === ".json" ? "Kinet project" : "Video", accept: { [mime]: [extension] } }],
  });
}

export async function writeSaveFile(handle, blob, name) {
  if (!handle) { download(blob, name); return; }
  const stream = await handle.createWritable();
  try {
    await stream.write(blob);
    await stream.close();
  } catch (error) {
    await stream.abort().catch(() => {});
    throw error;
  }
}
