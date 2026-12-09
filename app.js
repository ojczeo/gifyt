import { GIFEncoder, applyPalette, quantize } from "https://unpkg.com/gifenc@1.0.3?module";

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
  playPreview: document.querySelector("#play-preview"),
  setStart: document.querySelector("#set-start"),
  setEnd: document.querySelector("#set-end"),
  start: document.querySelector("#start-time"),
  end: document.querySelector("#end-time"),
  duration: document.querySelector("#duration-label"),
  resolution: document.querySelector("#resolution"),
  quality: document.querySelector("#quality"),
  fps: document.querySelector("#fps"),
  fpsLabel: document.querySelector("#fps-label"),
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
  corsNotice: document.querySelector("#cors-notice"),
  corsDetail: document.querySelector("#cors-detail"),
};

const MAX_CLIP_SECONDS = 30;
const MAX_VIDEO_BYTES = 500 * 1024 * 1024;
const YTDLP_MODULE_URL = "https://cdn.jsdelivr.net/npm/@project516/yt-dlp-wasm@0.8.0/src/browser.mjs";
const colorSchemePreference = window.matchMedia("(prefers-color-scheme: dark)");
let activeVideoUrl = null;
let gifUrl = null;
let loading = false;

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
  elements.fps.disabled = isBusy;
  elements.video.controls = !isBusy;
  dropTarget.setAttribute("aria-disabled", String(isBusy));
}

function hasValidClip() {
  const start = Number(elements.start.value);
  const end = Number(elements.end.value);
  return Boolean(elements.video.src) && Number.isFinite(start) && Number.isFinite(end) &&
    start >= 0 && end > start && end <= elements.video.duration;
}

function updateClipState() {
  const start = Number(elements.start.value);
  const end = Number(elements.end.value);
  const clipDuration = end - start;
  elements.duration.textContent = `${Number.isFinite(clipDuration) && clipDuration > 0 ? clipDuration.toFixed(1) : "0.0"} SEC`;
  elements.create.disabled = loading || !hasValidClip();
  elements.playPreview.disabled = loading || !hasValidClip();
}

function loadVideo(url, { crossOrigin = true } = {}) {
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
    loadVideo(URL.createObjectURL(blob), { crossOrigin: false });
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
    loadVideo(URL.createObjectURL(videoBlob), { crossOrigin: false });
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
elements.proxyCheck.addEventListener("click", checkProxyCors);

elements.fileInput.addEventListener("change", () => {
  const file = elements.fileInput.files?.[0];
  if (!file) return;
  elements.fileInput.value = "";
  if (!file.type.startsWith("video/")) {
    showError("Please choose a video file.");
    return;
  }
  elements.youtubeNote.hidden = true;
  loadVideo(URL.createObjectURL(file), { crossOrigin: false });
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
  if (!file.type.startsWith("video/")) {
    showError("Please drop a video file.");
    return;
  }
  elements.fileInput.value = "";
  setSourceTab("file");
  loadVideo(URL.createObjectURL(file), { crossOrigin: false });
});

elements.video.addEventListener("loadedmetadata", () => {
  elements.start.value = "0";
  elements.end.value = (Math.floor(elements.video.duration * 10) / 10).toFixed(1);
  elements.editor.hidden = false;
  elements.progressArea.hidden = true;
  setBusy(false);
  updateClipState();
});

elements.video.addEventListener("error", () => {
  if (!elements.video.src) return;
  setBusy(false);
  elements.editor.hidden = true;
  elements.create.disabled = true;
  elements.progressArea.hidden = true;
  showError("This video couldn't be loaded. Check the URL, or choose a supported local video file. Remote video hosts must allow CORS.");
});

elements.video.addEventListener("timeupdate", () => {
  if (!elements.video.paused && elements.video.currentTime >= Number(elements.end.value)) {
    elements.video.currentTime = Number(elements.start.value);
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

elements.fps.addEventListener("change", () => {
  elements.fpsLabel.textContent = `${elements.fps.value} frames / sec`;
});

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

window.addEventListener("beforeunload", () => {
  if (activeVideoUrl?.startsWith("blob:")) URL.revokeObjectURL(activeVideoUrl);
  if (gifUrl) URL.revokeObjectURL(gifUrl);
});
