import { ratios } from "./model.js";
export const exportDefaults = {
  format: "MP4",
  resolution: 1080,
  fps: 30,
  loops: 1,
};
export const resolutions = [
  [720, "720p"],
  [1080, "1080p"],
  [1440, "2K"],
  [2160, "4K"],
];
export const EXPORT_STORAGE_KEY = "kinet-export-preferences-v1";
export function validExportSettings(input = {}) {
  return {
    format: ["MP4", "WebM"].includes(input?.format) ? input.format : "MP4",
    resolution: resolutions.some(([n]) => n === input?.resolution)
      ? input.resolution
      : 1080,
    fps: [30, 60].includes(input?.fps) ? input.fps : 30,
    loops: [1, 2, 3, 4].includes(input?.loops) ? input.loops : 1,
  };
}
export function exportDimensions(ratio, resolution) {
  const aspect = ratios[ratio] || 1;
  const even = (n) => Math.round(n / 2) * 2;
  return aspect >= 1
    ? { width: even(resolution * aspect), height: resolution }
    : { width: resolution, height: even(resolution / aspect) };
}
export function exportSummary(project, options) {
  const settings = validExportSettings(options);
  const { width, height } = exportDimensions(
    project.ratio,
    settings.resolution,
  );
  const duration = project.duration * settings.loops;
  const bitrate = Math.round(
    Math.max(
      3000000,
      Math.min(120000000, width * height * settings.fps * 0.12),
    ),
  );
  const nativeBitrate = Math.min(120000000, bitrate * 2);
  const emptySlots = Array.from(
    { length: project.count },
    (_, i) => !project.media?.[i]?.src,
  ).filter(Boolean).length;
  return {
    ...settings,
    width,
    height,
    duration,
    bitrate,
    nativeBitrate,
    // Estimate the preferred native path; variable bitrate and CRF fallback sizes vary.
    estimatedBytes: Math.round(((nativeBitrate * duration) / 8) * 1.03),
    emptySlots,
  };
}
export const fileSize = (bytes) =>
  bytes < 1000000
    ? `${Math.round(bytes / 1000)} KB`
    : `${(bytes / 1000000).toFixed(1)} MB`;
export const videoTime = (seconds) =>
  seconds < 60
    ? `${Number(seconds.toFixed(1))} seconds`
    : `${Math.floor(seconds / 60)}m ${Number((seconds % 60).toFixed(1))}s`;
export function recordingType(format, supports) {
  const mp4 = ["video/mp4;codecs=avc1.42001f", "video/mp4"];
  const webm = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  const direct = (format === "MP4" ? mp4 : webm).find(supports);
  if (direct) return { mimeType: direct, convert: false };
  const fallback = webm.find(supports);
  if (format === "MP4" && fallback)
    return { mimeType: fallback, convert: true };
  throw Error(
    `${format} video recording is unavailable in this browser. Try another browser.`,
  );
}
