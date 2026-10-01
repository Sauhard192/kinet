export const PROJECT_STORAGE_LIMIT = 100 * 1024 * 1024;
const ACTIVE_KEY = "kinet-active-project";
let connection;
function database() {
  return connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("kinet-projects", 2);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("projects")) request.result.createObjectStore("projects", { keyPath: "id" });
      if (!request.result.objectStoreNames.contains("metadata")) request.result.createObjectStore("metadata");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { connection = null; reject(Error("Storage unavailable. Download your project to keep your changes.")); };
  });
}
export const projectBytes = (project) => new Blob([JSON.stringify(project)]).size;
export function activeProjectId() { try { return localStorage.getItem(ACTIVE_KEY); } catch { return null; } }
export function setActiveProjectId(id) { try { if (id) localStorage.setItem(ACTIVE_KEY, id); else localStorage.removeItem(ACTIVE_KEY); } catch {} }
export async function listProjects() {
  const db = await database();
  return new Promise((resolve, reject) => {
    const request = db.transaction("projects").objectStore("projects").getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function putProject(id, project, { touch = true } = {}) {
  const bytes = projectBytes(project);
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("projects", "readwrite"), store = tx.objectStore("projects");
    let result, failure;
    const request = store.getAll();
    request.onsuccess = () => {
      const records = request.result;
      if (records.reduce((sum, row) => sum + (row.id === id ? 0 : row.bytes), bytes) > PROJECT_STORAGE_LIMIT) {
        failure = Error("Not enough storage. Delete a project or use fewer images.");
        tx.abort(); return;
      }
      const old = records.find((row) => row.id === id);
      result = { id, project, bytes, createdAt: old?.createdAt || Date.now(), updatedAt: touch ? Date.now() : old?.updatedAt || Date.now() };
      store.put(result);
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = tx.onerror = () => reject(failure || Error("Couldn’t save locally. Download your project to keep your changes."));
  });
}
export async function removeProject(id) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("projects", "readwrite");
    tx.objectStore("projects").delete(id);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(Error("Could not delete this project. Please try again."));
  });
}

export async function libraryInitialized() {
  const db = await database();
  return new Promise((resolve, reject) => {
    const request = db.transaction("metadata").objectStore("metadata").get("initialized");
    request.onsuccess = () => resolve(Boolean(request.result));
    request.onerror = () => reject(request.error);
  });
}
export async function markLibraryInitialized() {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("metadata", "readwrite");
    tx.objectStore("metadata").put(true, "initialized");
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}
