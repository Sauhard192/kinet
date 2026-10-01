# Local project library

Projects are stored in IndexedDB (`kinet-projects`, projects store). The previous single-project localStorage entry is migrated on first use. The initialized metadata flag prevents deleted projects from being migrated again. The last active ID is stored under `kinet-active-project`.

`src/engine/projectLibrary.js` owns the fixed 100 MiB cap (100 × 1024 × 1024 bytes). Usage is the UTF-8 serialized project size, including embedded original image data and template state. The UI presents percentage used and shows MB in a tooltip. Base64 encoding adds overhead; this is not a sum of original image file sizes or the browser's entire origin usage.

All IndexedDB writes check the combined limit inside the same read/write transaction, including imports, duplicates and autosaves. Browser quota errors also leave the previous saved version intact. No automatic eviction or image compression is performed.

## Bulk upload integration

Bulk upload is being implemented separately. Its handlers were not changed for this feature. App's shared `change` function checks the complete candidate project against other cached projects before accepting a change. The upload flow should preflight its candidate project with `projectBytes`, `PROJECT_STORAGE_LIMIT`, and `listProjects`, excluding the active project ID from the existing total, before announcing upload success. The transactional check in `putProject` remains the final guard.

Callers should keep the current project intact when an upload is rejected. Account for data-URL encoding and remembered template state, not just file sizes. Show a storage-limit explanation and let users choose fewer images or remove projects.

Composition thumbnails are rendered from project data on the library page and are not stored as extra image copies. Exported backups continue to use the existing .kinet.json format. Tests, builds and browser verification were not run for this implementation, per the user's preference.
