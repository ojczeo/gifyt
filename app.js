import { GIFEncoder, applyPalette, quantize } from "https://unpkg.com/gifenc@1.0.3?module";

const elements = {
  fileTab: document.querySelector("#file-tab"),
  urlTab: document.querySelector("#url-tab"),
  filePanel: document.querySelector("#file-panel"),
  urlPanel: document.querySelector("#url-panel"),
  fileInput: document.querySelector("#video-file"),
  urlForm: document.querySelector("#url-form"),
  urlInput: document.querySelector("#video-url"),
  youtubeNote: document.querySelector("#youtube-note"),
  editor: document.querySelector("#editor"),
  video: document.querySelector("#video"),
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
};

const MAX_CLIP_SECONDS = 30;
const MAX_VIDEO_BYTES = 500 * 1024 * 1024;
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
}

function clearResult() {
  elements.result.hidden = true;
  if (gifUrl) URL.revokeObjectURL(gifUrl);
  gifUrl = null;
}

function clearError() {
  elements.error.hidden = true;
  elements.error.textContent = "";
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
  elements.start.disabled = isBusy;
  elements.end.disabled = isBusy;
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
    showError(reason);
  }
}

elements.fileTab.addEventListener("click", () => setSourceTab("file"));
elements.urlTab.addEventListener("click", () => setSourceTab("url"));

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
  const url = elements.urlInput.value.trim();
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
