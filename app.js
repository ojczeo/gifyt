import { GIFEncoder, applyPalette, quantize } from "./chrome-extension/vendor/gifenc.js";
import { clearGalleryGifs, listGalleryGifs, saveGalleryGif } from "./gallery.js";

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

const elements = {
  fileTab: document.querySelector("#file-tab"),
  urlTab: document.querySelector("#url-tab"),
  filePanel: document.querySelector("#file-panel"),
  urlPanel: document.querySelector("#url-panel"),
  fileInput: document.querySelector("#video-file"),
  urlForm: document.querySelector("#url-form"),
  urlInput: document.querySelector("#video-url"),
  urlKind: document.querySelector("#url-kind"),
  directUrlHint: document.querySelector("#direct-url-hint"),
  pageUrlHint: document.querySelector("#page-url-hint"),
  ytdlpSettings: document.querySelector("#yt-dlp-settings"),
  proxyUrl: document.querySelector("#proxy-url"),
  proxyKey: document.querySelector("#proxy-key"),
  proxyCheck: document.querySelector("#proxy-check"),
  proxyStatus: document.querySelector("#proxy-status"),
  youtubeNote: document.querySelector("#youtube-note"),
  editor: document.querySelector("#editor"),
  video: document.querySelector("#video"),
  showVideoProperties: document.querySelector("#show-video-properties"),
  videoPropertiesDialog: document.querySelector("#video-properties-dialog"),
  videoPropertySource: document.querySelector("#video-property-source"),
  videoPropertyName: document.querySelector("#video-property-name"),
  videoPropertyType: document.querySelector("#video-property-type"),
  videoPropertySize: document.querySelector("#video-property-size"),
  videoPropertyDimensions: document.querySelector("#video-property-dimensions"),
  videoPropertyDuration: document.querySelector("#video-property-duration"),
  videoPropertyFps: document.querySelector("#video-property-fps"),
  playPreview: document.querySelector("#play-preview"),
  stopPreview: document.querySelector("#stop-preview"),
  loopPreview: document.querySelector("#loop-preview"),
  setStart: document.querySelector("#set-start"),
  setEnd: document.querySelector("#set-end"),
  start: document.querySelector("#start-time"),
  end: document.querySelector("#end-time"),
  duration: document.querySelector("#duration-label"),
  resolution: document.querySelector("#resolution"),
  quality: document.querySelector("#quality"),
  fps: document.querySelector("#fps"),
  fpsLabel: document.querySelector("#fps-label"),
  fpsSourceHint: document.querySelector("#fps-source-hint"),
  saveInGallery: document.querySelector("#save-in-gallery"),
  settingsStatus: document.querySelector("#settings-status"),
  clearGallery: document.querySelector("#clear-gallery"),
  galleryEmpty: document.querySelector("#gallery-empty"),
  galleryGrid: document.querySelector("#gallery-grid"),
  galleryStatus: document.querySelector("#gallery-status"),
  theme: document.querySelector("#theme-select"),
  create: document.querySelector("#create-button"),
  progressArea: document.querySelector("#progress-area"),
  progress: document.querySelector("#progress"),
  progressPercent: document.querySelector("#progress-percent"),
  status: document.querySelector("#status-message"),
  result: document.querySelector("#result"),
  gifPreview: document.querySelector("#gif-preview"),
  resultDetails: document.querySelector("#result-details"),
  download: document.querySelector("#download-link"),
  error: document.querySelector("#error-message"),
  gifPreviewDialog: document.querySelector("#gif-preview-dialog"),
  gifPreviewDialogImage: document.querySelector("#gif-preview-dialog-image"),
  gifPreviewDialogDetails: document.querySelector("#gif-preview-dialog-details"),
  gifPreviewDialogDownload: document.querySelector("#gif-preview-dialog-download"),
  supportPromptContent: document.querySelector("#support-prompt-content"),
  supportDontShow: document.querySelector("#support-dont-show"),
  supportPreferenceStatus: document.querySelector("#support-preference-status"),
  corsNotice: document.querySelector("#cors-notice"),
  corsDetail: document.querySelector("#cors-detail"),
};

const MAX_CLIP_SECONDS = 30;
const MAX_VIDEO_BYTES = 500 * 1024 * 1024;
const SUPPORT_PROMPT_STORAGE_KEY = "gifyt-support-prompt-hidden";
const VIDEO_FILE_EXTENSIONS = new Set([
  "mp4", "m4v", "mov", "webm", "mkv", "avi", "wmv", "flv", "ogv", "ogg",
  "3gp", "3g2", "3gpp", "3gp2", "mpg", "mpeg", "mpe", "mpv", "m1v", "m2v",
  "mpeg4", "mp4v", "mp2", "ts", "mts", "m2t", "m2ts", "vob", "asf", "rm",
  "rmvb", "divx", "xvid", "mxf", "m2p", "qt", "dv",
]);
const VIDEO_MIME_TYPES = new Map([
  ["mp4", "video/mp4"], ["m4v", "video/mp4"], ["mpeg4", "video/mp4"], ["mp4v", "video/mp4"],
  ["mov", "video/quicktime"], ["qt", "video/quicktime"], ["webm", "video/webm"],
  ["mkv", "video/x-matroska"], ["avi", "video/x-msvideo"], ["wmv", "video/x-ms-wmv"],
  ["flv", "video/x-flv"], ["ogv", "video/ogg"], ["ogg", "video/ogg"],
  ["3gp", "video/3gpp"], ["3gpp", "video/3gpp"], ["3g2", "video/3gpp2"], ["3gp2", "video/3gpp2"],
  ["mpg", "video/mpeg"], ["mpeg", "video/mpeg"], ["mpe", "video/mpeg"], ["mpv", "video/mpeg"],
  ["m1v", "video/mpeg"], ["m2v", "video/mpeg"], ["mp2", "video/mpeg"], ["m2p", "video/mpeg"],
  ["ts", "video/mp2t"], ["mts", "video/mp2t"], ["m2t", "video/mp2t"], ["m2ts", "video/mp2t"],
  ["vob", "video/dvd"], ["asf", "video/x-ms-asf"], ["rm", "video/vnd.rn-realvideo"],
  ["rmvb", "video/vnd.rn-realvideo"], ["divx", "video/divx"], ["xvid", "video/x-xvid"],
  ["mxf", "application/mxf"], ["dv", "video/dv"],
]);
const FPS_PRESETS = [50, 25, 20, 10, 5];
const PRESET_STORAGE_KEY = "gifyt-last-preset";
const YTDLP_MODULE_URL = "https://cdn.jsdelivr.net/npm/@project516/yt-dlp-wasm@0.8.0/src/browser.mjs";
const colorSchemePreference = window.matchMedia("(prefers-color-scheme: dark)");
const presetControls = [elements.resolution, elements.quality, elements.fps];
let activeVideoUrl = null;
let videoSourceInfo = null;
let gifUrl = null;
let gifPreviewObjectUrl = null;
let galleryObjectUrls = [];
let sourceFps = null;
let sourceFpsEstimated = false;
let fpsDetectionToken = 0;
let loading = false;

function restoreLastPreset() {
  try {
    const saved = JSON.parse(localStorage.getItem(PRESET_STORAGE_KEY) || "null");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return;

    for (const control of presetControls) {
      const value = saved[control.id];
      if (typeof value === "string" && Array.from(control.options).some((option) => option.value === value)) {
        control.value = value;
      }
    }
  } catch {
    elements.settingsStatus.textContent = "Previous settings could not be loaded from this browser.";
  }
}

function saveLastPreset() {
  try {
    localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(Object.fromEntries(
      presetControls.map((control) => [control.id, control.value]),
    )));
    elements.settingsStatus.textContent = "Your settings are saved on this device.";
  } catch {
    elements.settingsStatus.textContent = "Your settings could not be saved in this browser.";
  }
}

function updateFpsLabel() {
  elements.fpsLabel.textContent = `${Number(elements.fps.value)} frames / sec`;
}

function isVideoFile(file) {
  const extension = file.name.split(".").pop()?.toLowerCase();
  return file.type.startsWith("video/") || VIDEO_FILE_EXTENSIONS.has(extension);
}

function getVideoFileType(file) {
  const extension = file.name.split(".").pop()?.toLowerCase();
  return file.type.startsWith("video/") ? file.type : VIDEO_MIME_TYPES.get(extension) || file.type;
}

function createVideoFileUrl(file) {
  const type = getVideoFileType(file);
  const videoFile = type === file.type ? file : new Blob([file], { type });
  return URL.createObjectURL(videoFile);
}

function getFilenameFromUrl(url) {
  const pathName = new URL(url).pathname.split("/").pop();
  if (!pathName) return "Remote video";
  try {
    return decodeURIComponent(pathName);
  } catch {
    return pathName;
  }
}

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "Unavailable";
  if (bytes < 1024) return `${bytes} bytes`;
  const units = ["KB", "MB", "GB"];
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)) - 1, units.length - 1);
  return `${(bytes / (1024 ** (unitIndex + 1))).toFixed(1)} ${units[unitIndex]}`;
}

function updateVideoProperties() {
  elements.videoPropertySource.textContent = videoSourceInfo?.source || "Unavailable";
  elements.videoPropertyName.textContent = videoSourceInfo?.name || "Unavailable";
  elements.videoPropertyType.textContent = videoSourceInfo?.type || "Unavailable";
  elements.videoPropertySize.textContent = formatFileSize(videoSourceInfo?.size);
  elements.videoPropertyDimensions.textContent = elements.video.videoWidth && elements.video.videoHeight
    ? `${elements.video.videoWidth} × ${elements.video.videoHeight} px`
    : "Unavailable";
  elements.videoPropertyDuration.textContent = Number.isFinite(elements.video.duration)
    ? `${elements.video.duration.toFixed(2)} sec`
    : "Unavailable";
  elements.videoPropertyFps.textContent = sourceFpsEstimated
    ? `~${sourceFps.toFixed(1)} FPS (estimated)`
    : "Unavailable";
}

function shouldShowSupportPrompt() {
  try {
    return localStorage.getItem(SUPPORT_PROMPT_STORAGE_KEY) !== "true";
  } catch {
    elements.supportPreferenceStatus.textContent = "This preference cannot be saved in this browser.";
    return true;
  }
}

function openGifPreview(blob, filename, details, includeSupport = false) {
  if (gifPreviewObjectUrl) URL.revokeObjectURL(gifPreviewObjectUrl);
  gifPreviewObjectUrl = URL.createObjectURL(blob);
  elements.gifPreviewDialogImage.src = gifPreviewObjectUrl;
  elements.gifPreviewDialogDetails.textContent = details;
  elements.gifPreviewDialogDownload.href = gifPreviewObjectUrl;
  elements.gifPreviewDialogDownload.download = filename;
  const showSupport = includeSupport && shouldShowSupportPrompt();
  elements.supportPromptContent.hidden = !showSupport;
  elements.gifPreviewDialog.classList.toggle("has-support", showSupport);
  elements.gifPreviewDialog.showModal();
}

function configureFpsOptions(maxFps) {
  const previous = Number(elements.fps.value);
  const available = FPS_PRESETS.filter((fps) => fps <= maxFps);
  if (available.length === 0) available.push(maxFps > 0 ? maxFps : 1);

  elements.fps.replaceChildren(...available.map((fps) => {
    const option = document.createElement("option");
    option.value = String(fps);
    option.textContent = FPS_PRESETS.includes(fps)
      ? `${fps} FPS${fps === 10 ? " · Balanced" : fps === 5 ? " · Smaller file" : ""}`
      : `${fps} FPS · source limit`;
    return option;
  }));

  const selected = available.includes(previous) ? previous : available.includes(10) ? 10 : available[0];
  elements.fps.value = String(selected);
  updateFpsLabel();
  if (selected !== previous) saveLastPreset();
}

function measureSourceFps(source, crossOrigin) {
  if (typeof HTMLVideoElement.prototype.requestVideoFrameCallback !== "function") {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const probe = document.createElement("video");
    probe.muted = true;
    probe.playsInline = true;
    probe.preload = "auto";
    probe.setAttribute("aria-hidden", "true");
    probe.tabIndex = -1;
    probe.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none;z-index:-1";
    document.body.append(probe);

    let callbackId;
    let timeoutId;
    let firstMediaTime;
    let lastMediaTime;
    let distinctFrames = 0;
    let completed = false;

    const finish = () => {
      if (completed) return;
      completed = true;
      window.clearTimeout(timeoutId);
      if (callbackId !== undefined && typeof probe.cancelVideoFrameCallback === "function") {
        probe.cancelVideoFrameCallback(callbackId);
      }

      const elapsed = lastMediaTime - firstMediaTime;
      const estimate = distinctFrames > 1 && elapsed > 0 ? (distinctFrames - 1) / elapsed : null;
      probe.pause();
      probe.removeAttribute("src");
      probe.load();
      probe.remove();
      resolve(Number.isFinite(estimate) && estimate > 0 ? estimate : null);
    };

    const onFrame = (_now, metadata) => {
      if (Number.isFinite(metadata.mediaTime) &&
          (lastMediaTime === undefined || metadata.mediaTime > lastMediaTime)) {
        firstMediaTime ??= metadata.mediaTime;
        lastMediaTime = metadata.mediaTime;
        distinctFrames += 1;
      }

      const elapsed = lastMediaTime - firstMediaTime;
      if ((distinctFrames >= 10 && elapsed >= 1) || distinctFrames >= 60) {
        finish();
      } else {
        callbackId = probe.requestVideoFrameCallback(onFrame);
      }
    };

    probe.addEventListener("loadedmetadata", () => {
      callbackId = probe.requestVideoFrameCallback(onFrame);
      probe.play().catch(finish);
    }, { once: true });
    probe.addEventListener("error", finish, { once: true });
    probe.addEventListener("ended", finish, { once: true });
    timeoutId = window.setTimeout(finish, 1800);
    probe.crossOrigin = crossOrigin;
    probe.src = source;
    probe.load();
  });
}

restoreLastPreset();
updateFpsLabel();

function getSavedTheme() {
  try {
    const savedTheme = localStorage.getItem("gifyt-theme");
    return ["system", "light", "dark"].includes(savedTheme) ? savedTheme : "system";
  } catch {
    return "system";
  }
}

function applyTheme(theme) {
  const isDark = theme === "dark" || (theme === "system" && colorSchemePreference.matches);
  document.documentElement.classList.toggle("dark", isDark);
  document.documentElement.style.colorScheme = isDark ? "dark" : "light";
  elements.theme.value = theme;
  document.querySelector('meta[name="theme-color"]').content = isDark ? "#10130f" : "#f3f5ee";
}

let selectedTheme = getSavedTheme();
applyTheme(selectedTheme);
elements.theme.addEventListener("change", () => {
  selectedTheme = elements.theme.value;
  try {
    if (selectedTheme === "system") localStorage.removeItem("gifyt-theme");
    else localStorage.setItem("gifyt-theme", selectedTheme);
  } catch {}
  applyTheme(selectedTheme);
});
colorSchemePreference.addEventListener("change", () => {
  if (selectedTheme === "system") applyTheme("system");
});

function isYouTubeUrl(value) {
  try {
    const host = new URL(value).hostname.toLowerCase();
    return host === "youtu.be" || host === "youtube.com" || host.endsWith(".youtube.com") ||
      host === "youtube-nocookie.com" || host.endsWith(".youtube-nocookie.com");
  } catch {
    return false;
  }
}

function setSourceTab(tab) {
  const isFileTab = tab === "file";
  elements.fileTab.classList.toggle("active", isFileTab);
  elements.fileTab.setAttribute("aria-selected", String(isFileTab));
  elements.urlTab.classList.toggle("active", !isFileTab);
  elements.urlTab.setAttribute("aria-selected", String(!isFileTab));
  elements.filePanel.hidden = !isFileTab;
  elements.urlPanel.hidden = isFileTab;
  elements.youtubeNote.hidden = true;
  clearError();
  clearCorsNotice();
}

setSourceTab("file");

function clearResult() {
  elements.result.hidden = true;
  if (gifUrl) URL.revokeObjectURL(gifUrl);
  gifUrl = null;
}

function clearError() {
  elements.error.hidden = true;
  elements.error.textContent = "";
}

function clearCorsNotice() {
  elements.corsNotice.hidden = true;
  elements.corsDetail.textContent = "";
}

function showCorsNotice(detail) {
  elements.corsDetail.textContent = detail;
  elements.corsNotice.hidden = false;
}

function showError(message) {
  elements.error.textContent = message;
  elements.error.hidden = false;
}

function setBusy(isBusy) {
  loading = isBusy;
  elements.create.disabled = isBusy || !hasValidClip();
  elements.fileInput.disabled = isBusy;
  elements.urlInput.disabled = isBusy;
  elements.fileTab.disabled = isBusy;
  elements.urlTab.disabled = isBusy;
  elements.urlForm.querySelector("button").disabled = isBusy;
  elements.urlKind.disabled = isBusy;
  elements.proxyUrl.disabled = isBusy;
  elements.proxyKey.disabled = isBusy;
  elements.proxyCheck.disabled = isBusy;
  elements.start.disabled = isBusy;
  elements.end.disabled = isBusy;
  elements.playPreview.disabled = isBusy || !hasValidClip();
  elements.setStart.disabled = isBusy;
  elements.setEnd.disabled = isBusy;
  elements.resolution.disabled = isBusy;
  elements.quality.disabled = isBusy;
  elements.fps.disabled = isBusy || sourceFps === null;
  elements.saveInGallery.disabled = isBusy;
  elements.video.controls = !isBusy;
  dropTarget.setAttribute("aria-disabled", String(isBusy));
}

function hasValidClip() {
  const start = Number(elements.start.value);
  const end = Number(elements.end.value);
  return sourceFps !== null && Boolean(elements.video.src) && Number.isFinite(start) && Number.isFinite(end) &&
    start >= 0 && end > start && end <= elements.video.duration;
}

function updateClipState() {
  const start = Number(elements.start.value);
  const end = Number(elements.end.value);
  const clipDuration = end - start;
  elements.duration.textContent = `${Number.isFinite(clipDuration) && clipDuration > 0 ? clipDuration.toFixed(1) : "0.0"} SEC`;
  elements.create.disabled = loading || !hasValidClip();
  elements.playPreview.disabled = loading || !hasValidClip();
  elements.stopPreview.disabled = loading || elements.video.paused || !hasValidClip();
}

function loadVideo(url, { crossOrigin = true, sourceInfo = null } = {}) {
  fpsDetectionToken += 1;
  sourceFps = null;
  sourceFpsEstimated = false;
  elements.fps.disabled = true;
  elements.fpsSourceHint.textContent = "Checking the video's frame rate…";
  configureFpsOptions(Number.POSITIVE_INFINITY);

  if (crossOrigin) {
    try {
      const parsedUrl = new URL(url);
      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        showError("Enter a direct video URL using HTTP or HTTPS.");
        return;
      }
      url = parsedUrl.href;
    } catch {
      showError("Enter a valid direct video URL.");
      return;
    }
  }
  clearError();
  clearCorsNotice();
  clearResult();
  elements.youtubeNote.hidden = true;
  elements.editor.hidden = true;
  elements.create.disabled = true;
  videoSourceInfo = sourceInfo;
  elements.video.pause();
  elements.video.removeAttribute("src");
  elements.video.load();
  if (activeVideoUrl?.startsWith("blob:")) URL.revokeObjectURL(activeVideoUrl);
  activeVideoUrl = url;
  elements.video.crossOrigin = crossOrigin ? "anonymous" : "";
  elements.video.src = url;
  elements.video.load();
}

async function downloadVideo(url) {
  let parsedUrl;
  try {
    parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      showError("Enter a direct video URL using HTTP or HTTPS.");
      return;
    }
  } catch {
    showError("Enter a valid direct video URL.");
    return;
  }

  clearError();
  clearCorsNotice();
  clearResult();
  elements.youtubeNote.hidden = true;
  elements.editor.hidden = true;
  elements.create.disabled = true;
  elements.video.pause();
  elements.video.removeAttribute("src");
  elements.video.load();
  if (activeVideoUrl?.startsWith("blob:")) URL.revokeObjectURL(activeVideoUrl);
  activeVideoUrl = null;
  setBusy(true);
  elements.progressArea.hidden = false;
  elements.progress.removeAttribute("value");
  elements.progressPercent.textContent = "";
  elements.status.textContent = "Downloading video to this browser…";

  try {
    const response = await fetch(parsedUrl.href);
    if (!response.ok) {
      throw new Error(`The video server responded with ${response.status}.`);
    }
    if (!response.body) {
      throw new Error("This browser can't download the video as a stream.");
    }

    const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() || "";
    if (contentType && !contentType.startsWith("video/") &&
        contentType !== "application/octet-stream" && contentType !== "binary/octet-stream") {
      throw new Error("That URL didn't return a video file. Use a direct video file URL.");
    }

    const contentLength = Number(response.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > MAX_VIDEO_BYTES) {
      throw new Error("The video is larger than the 500 MB browser download limit.");
    }
    const reader = response.body.getReader();
    const chunks = [];
    let downloadedBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      downloadedBytes += value.byteLength;
      if (downloadedBytes > MAX_VIDEO_BYTES) {
        await reader.cancel();
        throw new Error("The video is larger than the 500 MB browser download limit.");
      }
      chunks.push(value);

      if (Number.isFinite(contentLength) && contentLength > 0) {
        const percent = Math.min(99, Math.round((downloadedBytes / contentLength) * 100));
        elements.progress.value = percent;
        elements.progress.textContent = `${percent}%`;
        elements.progressPercent.textContent = `${percent}%`;
        elements.status.textContent = `Downloading video… ${(downloadedBytes / (1024 * 1024)).toFixed(1)} of ${(contentLength / (1024 * 1024)).toFixed(1)} MB`;
      } else {
        elements.progress.removeAttribute("value");
        elements.progressPercent.textContent = `${(downloadedBytes / (1024 * 1024)).toFixed(1)} MB`;
        elements.status.textContent = "Downloading video to this browser…";
      }
    }

    const blob = new Blob(chunks, { type: contentType || "video/mp4" });
    elements.progress.value = 100;
    elements.progress.textContent = "100%";
    elements.progressPercent.textContent = "100%";
    elements.status.textContent = "Video downloaded. Preparing preview…";
    loadVideo(URL.createObjectURL(blob), {
      crossOrigin: false,
      sourceInfo: {
        source: "Direct video URL",
        name: getFilenameFromUrl(parsedUrl.href),
        type: contentType || "Unknown",
        size: blob.size,
      },
    });
  } catch (error) {
    setBusy(false);
    elements.progressArea.hidden = true;
    elements.status.textContent = "Couldn't download this video.";
    const reason = error instanceof TypeError
      ? "The video couldn't be fetched. Check the URL and confirm the video host allows CORS."
      : error.message || "Something went wrong while downloading the video.";
    if (error instanceof TypeError) {
      showCorsNotice("The browser could not access the video host. It may be a CORS or network error.");
    }
    showError(reason);
  }
}

function parseProxyUrl(value) {
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("Enter a valid proxy URL.");
  }
  const isLocalProxy = ["localhost", "127.0.0.1"].includes(url.hostname);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && isLocalProxy)) {
    throw new Error("Enter a valid HTTPS proxy URL (HTTP is allowed for localhost).");
  }
  return url;
}

async function checkProxyCors() {
  elements.proxyCheck.disabled = true;
  elements.proxyStatus.textContent = "Checking proxy and CORS access…";
  clearCorsNotice();
  try {
    const requestUrl = parseProxyUrl(elements.proxyUrl.value);
    requestUrl.searchParams.set("url", "https://example.com/");
    const headers = { "X-Ytdlp-Headers": "{}" };
    if (elements.proxyKey.value) headers["X-Ytdlp-Key"] = elements.proxyKey.value;
    const response = await fetch(requestUrl.href, { headers });
    if (!response.ok) throw new Error(`The proxy returned HTTP ${response.status}.`);
    const upstreamStatus = Number(response.headers.get("X-Ytdlp-Status"));
    if (!Number.isFinite(upstreamStatus) || upstreamStatus < 200 || upstreamStatus >= 400) {
      throw new Error("The proxy did not successfully reach the test page.");
    }
    await response.body?.cancel();
    elements.proxyStatus.textContent = "Proxy and CORS access are working.";
    return true;
  } catch (error) {
    const detail = error instanceof TypeError
      ? "The browser could not reach the proxy or its CORS policy rejected this site."
      : error.message || "The proxy check failed.";
    elements.proxyStatus.textContent = "Proxy check failed.";
    showCorsNotice(`${detail} Configure a compatible proxy to allow this site's origin.`);
    return false;
  } finally {
    elements.proxyCheck.disabled = loading;
  }
}

async function downloadPlatformVideo(url) {
  let parsedUrl;
  try {
    parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      showError("Enter a video page URL using HTTP or HTTPS.");
      return;
    }
  } catch {
    showError("Enter a valid video page URL.");
    return;
  }

  let proxyUrl;
  try {
    proxyUrl = parseProxyUrl(elements.proxyUrl.value);
  } catch {
    showError("Enter a valid HTTPS proxy URL (HTTP is allowed for localhost).");
    elements.proxyUrl.focus();
    return;
  }

  clearError();
  clearCorsNotice();
  clearResult();
  elements.youtubeNote.hidden = true;
  elements.editor.hidden = true;
  elements.create.disabled = true;
  elements.video.pause();
  elements.video.removeAttribute("src");
  elements.video.load();
  if (activeVideoUrl?.startsWith("blob:")) URL.revokeObjectURL(activeVideoUrl);
  activeVideoUrl = null;
  setBusy(true);
  elements.progressArea.hidden = false;
  elements.progress.removeAttribute("value");
  elements.progressPercent.textContent = "";
  elements.status.textContent = "Checking proxy access…";

  let ytdlp;
  let tooLarge = false;
  try {
    if (!await checkProxyCors()) {
      setBusy(false);
      elements.progressArea.hidden = true;
      return;
    }
    elements.status.textContent = "Loading yt-dlp runtime (first use may take a moment)…";
    const { createYtDlp } = await import(YTDLP_MODULE_URL);
    ytdlp = await createYtDlp({
      corsProxy: proxyUrl.href,
      corsProxyKey: elements.proxyKey.value || undefined,
    });

    elements.status.textContent = "Finding video information…";
    const info = await ytdlp.extractInfo(parsedUrl.href, { noplaylist: true });
    if (info._type === "playlist") {
      throw new Error("This link points to a playlist. Enter the URL of a single video.");
    }

    elements.status.textContent = "Downloading video…";
    const [file] = await ytdlp.download(info, {
      noplaylist: true,
      format: "best[height<=480][ext=mp4]/best[height<=480]/best[ext=mp4]/best",
      max_filesize: MAX_VIDEO_BYTES,
    }, {
      onProgress(event) {
        if (event.status !== "downloading") return;
        const downloadedBytes = Number(event.downloadedBytes) || 0;
        const totalBytes = Number(event.totalBytes) || 0;
        if (downloadedBytes > MAX_VIDEO_BYTES) {
          tooLarge = true;
          ytdlp.terminate();
          return;
        }
        if (totalBytes > 0) {
          const percent = Math.min(99, Math.round((downloadedBytes / totalBytes) * 100));
          elements.progress.value = percent;
          elements.progressPercent.textContent = `${percent}%`;
          elements.status.textContent = `Downloading video… ${(downloadedBytes / (1024 * 1024)).toFixed(1)} of ${(totalBytes / (1024 * 1024)).toFixed(1)} MB`;
        } else {
          elements.progress.removeAttribute("value");
          elements.progressPercent.textContent = `${(downloadedBytes / (1024 * 1024)).toFixed(1)} MB`;
          elements.status.textContent = "Downloading video…";
        }
      },
    });
    if (tooLarge) {
      throw new Error("The video is larger than the 500 MB browser download limit.");
    }
    if (!file?.data) {
      throw new Error("yt-dlp did not produce a video file. Check that the link points to a supported video.");
    }
    if (file.data.byteLength > MAX_VIDEO_BYTES) {
      throw new Error("The video is larger than the 500 MB browser download limit.");
    }

    const videoBlob = new Blob([file.data], { type: file.mimeType || "video/mp4" });
    await ytdlp.close();
    ytdlp = null;
    elements.progress.value = 100;
    elements.progressPercent.textContent = "100%";
    elements.status.textContent = "Video downloaded. Preparing preview…";
    loadVideo(URL.createObjectURL(videoBlob), {
      crossOrigin: false,
      sourceInfo: {
        source: "Video page (yt-dlp)",
        name: info.title || "Video page download",
        type: file.mimeType || (info.ext && VIDEO_MIME_TYPES.get(info.ext)) || "Unknown",
        size: videoBlob.size,
      },
    });
  } catch (error) {
    ytdlp?.terminate();
    setBusy(false);
    elements.progressArea.hidden = true;
    elements.status.textContent = "Couldn't download this video.";
    showError(tooLarge
      ? "The video is larger than the 500 MB browser download limit."
      : error.message || "The video page could not be downloaded. Check the URL, proxy, and browser support.");
  }
}

elements.fileTab.addEventListener("click", () => setSourceTab("file"));
elements.urlTab.addEventListener("click", () => setSourceTab("url"));
elements.urlKind.addEventListener("change", () => {
  const isPage = elements.urlKind.value === "page";
  elements.directUrlHint.hidden = isPage;
  elements.pageUrlHint.hidden = !isPage;
  elements.ytdlpSettings.hidden = !isPage;
  elements.youtubeNote.hidden = true;
  clearError();
});
const remoteUrlGuide = document.querySelector("#advanced-remote-urls");
if (window.location.hash === "#advanced-remote-urls") {
  setSourceTab("url");
  remoteUrlGuide.open = true;
  window.requestAnimationFrame(() => remoteUrlGuide.scrollIntoView({ block: "start" }));
}
elements.proxyCheck.addEventListener("click", checkProxyCors);

elements.fileInput.addEventListener("change", () => {
  const file = elements.fileInput.files?.[0];
  if (!file) return;
  elements.fileInput.value = "";
  if (!isVideoFile(file)) {
    showError("Choose a video file in a supported format, such as MP4, WebM, MOV, MKV or AVI.");
    return;
  }
  elements.youtubeNote.hidden = true;
  loadVideo(createVideoFileUrl(file), {
    crossOrigin: false,
    sourceInfo: {
      source: "Local file",
      name: file.name,
      type: getVideoFileType(file) || "Unknown",
      size: file.size,
    },
  });
});

elements.urlForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (loading) return;
  clearError();
  clearCorsNotice();
  const url = elements.urlInput.value.trim();
  if (elements.urlKind.value === "page") {
    downloadPlatformVideo(url);
    return;
  }
  if (isYouTubeUrl(url)) {
    elements.video.pause();
    elements.editor.hidden = true;
    elements.youtubeNote.hidden = false;
    elements.create.disabled = true;
    clearResult();
    return;
  }
  downloadVideo(url);
});

const dropTarget = document.querySelector(".file-drop");
for (const eventName of ["dragenter", "dragover"]) {
  dropTarget.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropTarget.classList.add("dragging");
  });
}
for (const eventName of ["dragleave", "drop"]) {
  dropTarget.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropTarget.classList.remove("dragging");
  });
}
dropTarget.addEventListener("drop", (event) => {
  if (loading) return;
  const file = event.dataTransfer?.files?.[0];
  if (!file) return;
  if (!isVideoFile(file)) {
    showError("Drop a video file in a supported format, such as MP4, WebM, MOV, MKV or AVI.");
    return;
  }
  elements.fileInput.value = "";
  setSourceTab("file");
  loadVideo(createVideoFileUrl(file), {
    crossOrigin: false,
    sourceInfo: {
      source: "Local file",
      name: file.name,
      type: getVideoFileType(file) || "Unknown",
      size: file.size,
    },
  });
});

elements.video.addEventListener("loadedmetadata", () => {
  const detectionToken = fpsDetectionToken;
  elements.start.value = "0";
  elements.end.value = (Math.floor(elements.video.duration * 10) / 10).toFixed(1);
  elements.editor.hidden = false;
  elements.progressArea.hidden = true;
  setBusy(false);
  updateClipState();
  updateVideoProperties();

  measureSourceFps(elements.video.currentSrc, elements.video.crossOrigin).then((measuredFps) => {
    if (detectionToken !== fpsDetectionToken) return;
    if (Number.isFinite(measuredFps) && measuredFps > 0) {
      sourceFps = measuredFps;
      sourceFpsEstimated = true;
      elements.fpsSourceHint.textContent = `Estimated source: ${sourceFps.toFixed(1)} FPS. Available rates are capped at this estimate.`;
    } else {
      sourceFps = 1;
      sourceFpsEstimated = false;
      elements.fpsSourceHint.textContent = "Could not estimate the source frame rate; limited to 1 FPS.";
    }
    configureFpsOptions(sourceFps);
    setBusy(false);
    updateClipState();
    updateVideoProperties();
  }).catch((error) => {
    if (detectionToken !== fpsDetectionToken) return;
    sourceFps = 1;
    sourceFpsEstimated = false;
    elements.fpsSourceHint.textContent = `Could not estimate the source frame rate; limited to 1 FPS. ${error.message || ""}`.trim();
    configureFpsOptions(sourceFps);
    setBusy(false);
    updateClipState();
    updateVideoProperties();
  });
});

elements.showVideoProperties.addEventListener("click", () => {
  updateVideoProperties();
  elements.videoPropertiesDialog.showModal();
});

elements.video.addEventListener("error", () => {
  if (!elements.video.src) return;
  fpsDetectionToken += 1;
  sourceFps = null;
  setBusy(false);
  elements.editor.hidden = true;
  elements.create.disabled = true;
  elements.progressArea.hidden = true;
  elements.fpsSourceHint.textContent = "The source frame rate is unavailable because this video could not be decoded.";
  showError("This video couldn't be decoded. Try MP4 (H.264) or WebM; support for MKV, AVI and other containers depends on your browser. Remote URLs must also allow CORS.");
});

elements.video.addEventListener("timeupdate", () => {
  if (!elements.video.paused && elements.video.currentTime >= Number(elements.end.value)) {
    if (elements.loopPreview.checked) {
      elements.video.currentTime = Number(elements.start.value);
    } else {
      elements.video.pause();
      elements.video.currentTime = Number(elements.end.value);
    }
  }
});

function setClipPoint(input, otherInput, pointName) {
  const timestamp = Math.min(
    Math.round(elements.video.currentTime * 10) / 10,
    Math.floor(elements.video.duration * 10) / 10,
  );
  const otherPoint = Number(otherInput.value);
  if ((pointName === "start" && timestamp >= otherPoint) ||
      (pointName === "end" && timestamp <= otherPoint)) {
    showError(`The ${pointName} point must be ${pointName === "start" ? "before" : "after"} the other trim point.`);
    return;
  }
  input.value = timestamp.toFixed(1);
  updateClipState();
  clearResult();
  clearError();
}

elements.setStart.addEventListener("click", () => setClipPoint(elements.start, elements.end, "start"));
elements.setEnd.addEventListener("click", () => setClipPoint(elements.end, elements.start, "end"));
elements.playPreview.addEventListener("click", () => {
  if (!hasValidClip()) return;
  clearError();
  elements.video.pause();
  elements.video.currentTime = Number(elements.start.value);
  elements.video.play().catch((error) => {
    showError(error.name === "NotAllowedError"
      ? "The browser blocked video playback. Use the video controls to try again."
      : error.message || "The video preview could not be played.");
  });
});
elements.stopPreview.addEventListener("click", () => elements.video.pause());
elements.video.addEventListener("play", updateClipState);
elements.video.addEventListener("pause", updateClipState);
elements.supportDontShow.addEventListener("change", () => {
  try {
    if (elements.supportDontShow.checked) {
      localStorage.setItem(SUPPORT_PROMPT_STORAGE_KEY, "true");
      elements.supportPreferenceStatus.textContent = "Saved. The prompt will stay hidden until this app's local data is cleared.";
    } else {
      localStorage.removeItem(SUPPORT_PROMPT_STORAGE_KEY);
      elements.supportPreferenceStatus.textContent = "The prompt may appear after your next GIF.";
    }
  } catch {
    elements.supportPreferenceStatus.textContent = "Could not save this preference; the prompt may appear again.";
  }
});

for (const control of presetControls) {
  control.addEventListener("change", () => {
    saveLastPreset();
    if (control === elements.fps) updateFpsLabel();
  });
}

for (const input of [elements.start, elements.end]) {
  input.addEventListener("input", () => {
    const timestamp = Number(input.value);
    if (Number.isFinite(timestamp) && timestamp >= 0 && timestamp <= elements.video.duration) {
      elements.video.currentTime = timestamp;
    }
    updateClipState();
    clearError();
    clearResult();
  });
}

function setBothClipPointsAtPlayhead() {
  if (!Number.isFinite(elements.video.currentTime) || !Number.isFinite(elements.video.duration)) return;
  const timestamp = Math.max(
    0,
    Math.min(
      Math.round(elements.video.currentTime * 10),
      Math.floor(elements.video.duration * 10),
    ),
  ) / 10;
  elements.start.value = timestamp.toFixed(1);
  elements.end.value = timestamp.toFixed(1);
  updateClipState();
  clearError();
  clearResult();
}

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector("dialog[open]")) return;
  if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable='true']")) return;

  const shortcut = event.key.toLowerCase();
  const isArrow = event.key === "ArrowLeft" || event.key === "ArrowRight";
  const isLetterShortcut = !event.shiftKey && ["e", "s", "d", "p", "l"].includes(shortcut);
  if (!isArrow && !isLetterShortcut) return;
  if (!elements.video.src) return;

  if (isLetterShortcut) {
    event.preventDefault();
    switch (shortcut) {
      case "e":
        elements.setEnd.click();
        break;
      case "s":
        elements.setStart.click();
        break;
      case "d":
        setBothClipPointsAtPlayhead();
        break;
      case "p":
        if (elements.video.paused || elements.video.ended) elements.playPreview.click();
        else elements.video.pause();
        break;
      case "l":
        elements.loopPreview.click();
        break;
    }
    return;
  }

  if (!Number.isFinite(elements.video.duration) || elements.video.duration <= 0) return;
  event.preventDefault();
  const direction = event.key === "ArrowLeft" ? -1 : 1;
  const input = event.shiftKey ? elements.end : elements.start;
  const other = event.shiftKey ? elements.start : elements.end;
  const current = Math.round(Number(input.value) * 10);
  const otherTime = Math.round(Number(other.value) * 10);
  const max = Math.floor(elements.video.duration * 10);
  const lower = event.shiftKey ? otherTime + 1 : 0;
  const upper = event.shiftKey ? max : otherTime - 1;
  if (!Number.isFinite(current) || !Number.isFinite(otherTime) || lower > upper) return;
  const next = Math.min(upper, Math.max(lower, current + direction));

  if (next === current) return;
  input.value = (next / 10).toFixed(1);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});

function waitForSeek(video, time) {
  if (Math.abs(video.currentTime - time) < 0.001) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      video.removeEventListener("seeked", onSeeked);
      reject(new Error("Seeking in this video took too long."));
    }, 5000);
    function onSeeked() {
      window.clearTimeout(timeout);
      resolve();
    }
    video.addEventListener("seeked", onSeeked, { once: true });
    video.currentTime = time;
  });
}

function updateProgress(done, total) {
  const percent = Math.round((done / total) * 100);
  elements.progress.value = percent;
  elements.progress.textContent = `${percent}%`;
  elements.progressPercent.textContent = `${percent}%`;
  elements.status.textContent = `Encoding frame ${done} of ${total}…`;
}

function setGalleryStatus(message, isError = false) {
  elements.galleryStatus.textContent = message;
  elements.galleryStatus.classList.toggle("is-error", isError);
}

function releaseGalleryObjectUrls() {
  for (const url of galleryObjectUrls) URL.revokeObjectURL(url);
  galleryObjectUrls = [];
}

elements.gifPreviewDialog.addEventListener("click", (event) => {
  if (event.target === elements.gifPreviewDialog) elements.gifPreviewDialog.close();
});
elements.gifPreviewDialog.addEventListener("close", () => {
  elements.gifPreviewDialogImage.removeAttribute("src");
  elements.gifPreviewDialogDownload.removeAttribute("href");
  if (gifPreviewObjectUrl) URL.revokeObjectURL(gifPreviewObjectUrl);
  gifPreviewObjectUrl = null;
});

async function renderGallery() {
  releaseGalleryObjectUrls();
  const gifs = await listGalleryGifs();
  elements.galleryGrid.replaceChildren();
  elements.galleryEmpty.hidden = gifs.length > 0;
  elements.galleryGrid.hidden = gifs.length === 0;
  elements.clearGallery.disabled = gifs.length === 0;

  if (gifs.length === 0) {
    elements.galleryEmpty.textContent = "No saved GIFs yet. Turn on “Save generated GIF in my local gallery” before creating one.";
    setGalleryStatus("");
    return;
  }

  const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
  for (const [index, gif] of gifs.entries()) {
    const created = new Date(gif.createdAt);
    const objectUrl = URL.createObjectURL(gif.blob);
    galleryObjectUrls.push(objectUrl);

    const card = document.createElement("article");
    card.className = "gallery-card";

    const image = document.createElement("img");
    image.src = objectUrl;
    image.alt = `Saved GIF ${index + 1}`;
    image.loading = "lazy";

    const preview = document.createElement("button");
    preview.type = "button";
    preview.className = "gallery-preview-button";
    preview.setAttribute("aria-label", `Preview saved GIF ${index + 1}`);
    preview.append(image);
    const downloadFilename = `gifyt-${created.toISOString().replace(/[:.]/g, "-")}.gif`;
    preview.addEventListener("click", () => {
      openGifPreview(
        gif.blob,
        downloadFilename,
        `${gif.width} × ${gif.height} px · ${(gif.blob.size / 1024).toFixed(0)} KB · ${dateFormatter.format(created)}`,
      );
    });

    const details = document.createElement("div");
    details.className = "gallery-card-details";
    const date = document.createElement("span");
    date.textContent = dateFormatter.format(created);
    const size = document.createElement("span");
    size.textContent = `${(gif.blob.size / 1024).toFixed(0)} KB`;
    details.append(date, size);

    const download = document.createElement("a");
    download.className = "button button-secondary";
    download.href = objectUrl;
    download.download = downloadFilename;
    download.textContent = "Download GIF";

    card.append(preview, details, download);
    elements.galleryGrid.append(card);
  }
  setGalleryStatus("");
}

renderGallery().catch((error) => {
  elements.galleryEmpty.hidden = false;
  elements.galleryEmpty.textContent = "Your saved GIFs could not be loaded.";
  elements.galleryGrid.hidden = true;
  elements.clearGallery.disabled = true;
  setGalleryStatus(error.message || "The local gallery is unavailable.", true);
});

async function createGif() {
  clearError();
  clearResult();
  if (!hasValidClip()) {
    showError("Choose a valid start and end time before creating your GIF.");
    return;
  }

  const video = elements.video;
  const start = Number(elements.start.value);
  const end = Number(elements.end.value);
  const clipDuration = end - start;
  const fps = Number(elements.fps.value);
  if (clipDuration > MAX_CLIP_SECONDS) {
    showError(`For reliable in-browser processing, choose a clip no longer than ${MAX_CLIP_SECONDS} seconds.`);
    return;
  }
  const frameCount = Math.ceil(clipDuration * fps);
  if (frameCount < 1) {
    showError("Choose a clip that is at least 0.1 seconds long.");
    return;
  }

  const saveToGallery = elements.saveInGallery.checked;
  setBusy(true);
  elements.progressArea.hidden = false;
  elements.progress.value = 0;
  elements.progress.textContent = "0%";
  elements.progressPercent.textContent = "0%";
  elements.status.textContent = "Preparing your GIF…";

  try {
    const targetWidth = Number(elements.resolution.value);
    const scale = Math.min(1, targetWidth / video.videoWidth);
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Your browser couldn't create a video canvas.");

    const gif = GIFEncoder();
    const maxColors = Number(elements.quality.value);
    video.pause();

    for (let frame = 0; frame < frameCount; frame += 1) {
      const time = Math.min(end, start + frame / fps);
      await waitForSeek(video, time);
      context.drawImage(video, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height).data;
      const palette = quantize(pixels, maxColors);
      const indexedPixels = applyPalette(pixels, palette);
      gif.writeFrame(indexedPixels, width, height, {
        palette,
        delay: 1000 / fps,
        repeat: 0,
      });
      updateProgress(frame + 1, frameCount);
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    }

    gif.finish();
    const blob = new Blob([gif.bytes()], { type: "image/gif" });
    gifUrl = URL.createObjectURL(blob);
    elements.gifPreview.src = gifUrl;
    elements.download.href = gifUrl;
    elements.resultDetails.textContent = `${width} × ${height} px · ${(blob.size / 1024).toFixed(0)} KB`;
    elements.result.hidden = false;
    elements.status.textContent = "Your GIF is ready.";
    elements.progress.value = 100;
    elements.progress.textContent = "100%";
    elements.progressPercent.textContent = "100%";
    openGifPreview(blob, "gifyt.gif", elements.resultDetails.textContent, true);

    if (saveToGallery) {
      try {
        await saveGalleryGif(blob, width, height);
      } catch (error) {
        setGalleryStatus(`Your GIF is ready, but it could not be saved: ${error.message || "local storage is unavailable."}`, true);
        return;
      }

      try {
        await renderGallery();
        setGalleryStatus("GIF saved to your local gallery.");
      } catch (error) {
        setGalleryStatus(`GIF was saved, but the gallery could not be refreshed: ${error.message || "unknown storage error."}`, true);
      }
    }
  } catch (error) {
    const reason = error.name === "SecurityError"
      ? "This video host doesn't allow browser access to its frames (CORS). Try a local video file or a different direct video URL."
      : error.message || "Something went wrong while creating your GIF.";
    showError(reason);
    elements.status.textContent = "Couldn't create this GIF.";
  } finally {
    setBusy(false);
  }
}

elements.create.addEventListener("click", createGif);
elements.clearGallery.addEventListener("click", async () => {
  if (!window.confirm("Clear all GIFs saved in this browser? This cannot be undone.")) return;

  elements.clearGallery.disabled = true;
  try {
    await clearGalleryGifs();
    await renderGallery();
    setGalleryStatus("Your local gallery has been cleared.");
  } catch (error) {
    elements.clearGallery.disabled = false;
    setGalleryStatus(`The gallery could not be cleared: ${error.message || "unknown storage error."}`, true);
  }
});

window.addEventListener("beforeunload", () => {
  if (activeVideoUrl?.startsWith("blob:")) URL.revokeObjectURL(activeVideoUrl);
  if (gifUrl) URL.revokeObjectURL(gifUrl);
  releaseGalleryObjectUrls();
});
