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

// Saves several files ({ name, blob() }) into one folder the user picks, never
// replacing a file already there; browsers without a folder picker download
// them one by one. Returns whether a folder was used. Call from a user gesture.
export async function saveFiles(files, extension) {
  const folder = typeof window.showDirectoryPicker === "function"
    ? await window.showDirectoryPicker({ mode: "readwrite" }) : null;
  const used = new Set();
  const taken = async (name) => {
    if (used.has(name.toLowerCase())) return true;
    if (!folder) return false;
    try { await folder.getFileHandle(name); return true; }
    catch (error) {
      if (error.name === "NotFoundError") return false;
      if (error.name === "TypeMismatchError") return true;
      throw error;
    }
  };
  for (const file of files) {
    const base = file.name.slice(0, -extension.length);
    let name = file.name;
    for (let n = 2; await taken(name); n++) name = `${base} (${n})${extension}`;
    used.add(name.toLowerCase());
    const handle = folder ? await folder.getFileHandle(name, { create: true }) : null;
    await writeSaveFile(handle, file.blob(), name);
    // Browsers drop downloads that start at the same moment.
    if (!folder) await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return Boolean(folder);
}
