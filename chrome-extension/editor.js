import { GIFEncoder, applyPalette, quantize } from "./vendor/gifenc.js";

const elements = {
  record: document.querySelector("#record-button"),
  stop: document.querySelector("#stop-button"),
  captureStatus: document.querySelector("#capture-status"),
  error: document.querySelector("#error-message"),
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
  start: document.querySelector("#start-time"),
  end: document.querySelector("#end-time"),
  duration: document.querySelector("#duration-label"),
  playPreview: document.querySelector("#play-preview"),
  stopPreview: document.querySelector("#stop-preview"),
  loopPreview: document.querySelector("#loop-preview"),
  setStart: document.querySelector("#set-start"),
  setEnd: document.querySelector("#set-end"),
  resolution: document.querySelector("#resolution"),
  quality: document.querySelector("#quality"),
  fps: document.querySelector("#fps"),
  fpsLabel: document.querySelector("#fps-label"),
  create: document.querySelector("#create-button"),
  progressArea: document.querySelector("#progress-area"),
  progress: document.querySelector("#progress"),
  progressPercent: document.querySelector("#progress-percent"),
  status: document.querySelector("#status-message"),
  result: document.querySelector("#result"),
  gifPreview: document.querySelector("#gif-preview"),
  resultDetails: document.querySelector("#result-details"),
  download: document.querySelector("#download-link"),
  gifPreviewDialog: document.querySelector("#gif-preview-dialog"),
  gifPreviewDialogImage: document.querySelector("#gif-preview-dialog-image"),
  gifPreviewDialogDetails: document.querySelector("#gif-preview-dialog-details"),
  gifPreviewDialogDownload: document.querySelector("#gif-preview-dialog-download"),
  supportPromptContent: document.querySelector("#support-prompt-content"),
  supportDontShow: document.querySelector("#support-dont-show"),
  supportPreferenceStatus: document.querySelector("#support-preference-status"),
};

const MAX_CLIP_SECONDS = 30;
const SUPPORT_PROMPT_STORAGE_KEY = "gifyt-support-prompt-hidden";
let recorder = null;
let captureStream = null;
let recordedChunks = [];
let recordedUrl = null;
let recordedBlob = null;
let gifUrl = null;
let gifPreviewObjectUrl = null;
let recordingTimer = null;
let recordingStartedAt = 0;
let recordedDuration = 0;
let encoding = false;

function showError(message) {
  elements.error.textContent = message;
  elements.error.hidden = false;
}

function clearError() {
  elements.error.hidden = true;
  elements.error.textContent = "";
}

function clearResult() {
  elements.result.hidden = true;
  if (gifUrl) URL.revokeObjectURL(gifUrl);
  gifUrl = null;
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
  const duration = end - start;
  elements.duration.textContent = `${Number.isFinite(duration) && duration > 0 ? duration.toFixed(1) : "0.0"} SEC`;
  elements.create.disabled = encoding || !hasValidClip();
  elements.playPreview.disabled = !hasValidClip();
  elements.stopPreview.disabled = elements.video.paused || !hasValidClip();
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

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "Unavailable";
  if (bytes < 1024) return `${bytes} bytes`;
  const units = ["KB", "MB", "GB"];
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)) - 1, units.length - 1);
  return `${(bytes / (1024 ** (unitIndex + 1))).toFixed(1)} ${units[unitIndex]}`;
}

function updateVideoProperties() {
  elements.videoPropertySource.textContent = "Browser-tab capture";
  elements.videoPropertyName.textContent = "Temporary tab recording";
  elements.videoPropertyType.textContent = recordedBlob?.type || "Unavailable";
  elements.videoPropertySize.textContent = formatFileSize(recordedBlob?.size);
  elements.videoPropertyDimensions.textContent = elements.video.videoWidth && elements.video.videoHeight
    ? `${elements.video.videoWidth} × ${elements.video.videoHeight} px`
    : "Unavailable";
  const duration = Number.isFinite(elements.video.duration) ? elements.video.duration : recordedDuration;
  elements.videoPropertyDuration.textContent = Number.isFinite(duration) && duration > 0
    ? `${duration.toFixed(2)} sec`
    : "Unavailable";
  elements.videoPropertyFps.textContent = "Not provided by Chrome's tab-capture metadata";
}

function stopCapture() {
  if (recorder?.state === "recording") recorder.stop();
  elements.stop.disabled = true;
}

function finishRecording() {
  clearInterval(recordingTimer);
  recordingTimer = null;
  recordedDuration = (Date.now() - recordingStartedAt) / 1000;
  const chunks = recordedChunks;
  captureStream?.getTracks().forEach((track) => track.stop());
  captureStream = null;
  elements.stop.disabled = true;
  elements.record.disabled = false;

  if (!chunks.length) {
    elements.captureStatus.textContent = "No video was captured.";
    showError("The browser did not provide any recorded video data. Try capturing the tab again.");
    return;
  }

  const blob = new Blob(chunks, { type: recorder.mimeType || "video/webm" });
  recordedBlob = blob;
  if (recordedUrl) URL.revokeObjectURL(recordedUrl);
  recordedUrl = URL.createObjectURL(blob);
  elements.showVideoProperties.disabled = true;
  elements.video.src = recordedUrl;
  elements.video.load();
  elements.captureStatus.textContent = `Capture ready · ${(blob.size / (1024 * 1024)).toFixed(1)} MB. Trim your clip below.`;
  elements.editor.hidden = false;
}

async function startCapture() {
  clearError();
  clearResult();
  elements.record.disabled = true;
  elements.captureStatus.textContent = "Choose the browser tab with your video in Chrome's sharing prompt.";

  try {
    captureStream = await navigator.mediaDevices.getDisplayMedia({
      audio: false,
      video: { displaySurface: "browser" },
    });
    const displaySurface = captureStream.getVideoTracks()[0]?.getSettings().displaySurface;
    if (displaySurface && displaySurface !== "browser") {
      captureStream.getTracks().forEach((track) => track.stop());
      captureStream = null;
      throw new Error("Choose a browser tab in Chrome's sharing prompt.");
    }
    const mimeType = [
      "video/webm;codecs=vp9",
      "video/webm;codecs=vp8",
      "video/webm",
    ].find((candidate) => MediaRecorder.isTypeSupported(candidate));
    if (!mimeType) throw new Error("This browser does not support WebM video recording.");

    recorder = new MediaRecorder(captureStream, { mimeType });
    recordedChunks = [];
    recorder.addEventListener("dataavailable", (event) => {
      if (event.data.size) recordedChunks.push(event.data);
    });
    recorder.addEventListener("stop", finishRecording, { once: true });
    recorder.addEventListener("error", (event) => {
      showError(event.error?.message || "The browser could not record this tab.");
      stopCapture();
    }, { once: true });
    captureStream.getVideoTracks()[0]?.addEventListener("ended", stopCapture, { once: true });
    recorder.start(250);
    recordingStartedAt = Date.now();
    elements.stop.disabled = false;
    elements.captureStatus.textContent = `Recording · ${MAX_CLIP_SECONDS} seconds maximum. Switch back here to stop sooner.`;
    recordingTimer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - recordingStartedAt) / 1000);
      const remaining = Math.max(0, MAX_CLIP_SECONDS - elapsed);
      elements.captureStatus.textContent = `Recording · ${remaining} seconds remaining. Switch back here to stop sooner.`;
      if (remaining === 0) stopCapture();
    }, 250);
  } catch (error) {
    captureStream?.getTracks().forEach((track) => track.stop());
    captureStream = null;
    elements.record.disabled = false;
    elements.stop.disabled = true;
    elements.captureStatus.textContent = "Capture did not start.";
    showError(error.name === "NotAllowedError"
      ? "Tab capture was cancelled. Click the button and choose a browser tab to try again."
      : error.message || "The browser could not capture this tab.");
  }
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
    showError(`Choose a clip no longer than ${MAX_CLIP_SECONDS} seconds.`);
    return;
  }
  const frameCount = Math.ceil(clipDuration * fps);
  if (frameCount < 1) {
    showError("Choose a clip that is at least 0.1 seconds long.");
    return;
  }

  encoding = true;
  updateClipState();
  elements.record.disabled = true;
  elements.progressArea.hidden = false;
  elements.progress.value = 0;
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
    elements.progressPercent.textContent = "100%";
    openGifPreview(blob, "gifyt.gif", elements.resultDetails.textContent, true);
  } catch (error) {
    showError(error.message || "Something went wrong while creating your GIF.");
    elements.status.textContent = "Couldn't create this GIF.";
  } finally {
    encoding = false;
    elements.record.disabled = false;
    updateClipState();
  }
}

elements.record.addEventListener("click", startCapture);
elements.stop.addEventListener("click", stopCapture);
elements.create.addEventListener("click", createGif);
elements.fps.addEventListener("change", () => {
  elements.fpsLabel.textContent = `${elements.fps.value} frames / sec`;
});
elements.video.addEventListener("loadedmetadata", () => {
  elements.showVideoProperties.disabled = false;
  elements.start.value = "0";
  const duration = Number.isFinite(elements.video.duration)
    ? Math.min(elements.video.duration, recordedDuration)
    : recordedDuration;
  elements.end.value = (Math.floor(duration * 10) / 10).toFixed(1);
  updateClipState();
  updateVideoProperties();
});
elements.showVideoProperties.addEventListener("click", () => {
  updateVideoProperties();
  elements.videoPropertiesDialog.showModal();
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
elements.setStart.addEventListener("click", () => {
  const timestamp = Math.round(elements.video.currentTime * 10) / 10;
  if (timestamp >= Number(elements.end.value)) {
    showError("The start point must be before the end point.");
    return;
  }
  elements.start.value = timestamp.toFixed(1);
  clearError();
  clearResult();
  updateClipState();
});
elements.setEnd.addEventListener("click", () => {
  const timestamp = Math.min(
    Math.round(elements.video.currentTime * 10) / 10,
    Math.floor(elements.video.duration * 10) / 10,
  );
  if (timestamp <= Number(elements.start.value)) {
    showError("The end point must be after the start point.");
    return;
  }
  elements.end.value = timestamp.toFixed(1);
  clearError();
  clearResult();
  updateClipState();
});
elements.playPreview.addEventListener("click", () => {
  if (!hasValidClip()) return;
  clearError();
  elements.video.pause();
  elements.video.currentTime = Number(elements.start.value);
  elements.video.play().catch((error) => showError(error.message || "The video preview could not be played."));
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
elements.gifPreviewDialog.addEventListener("click", (event) => {
  if (event.target === elements.gifPreviewDialog) elements.gifPreviewDialog.close();
});
elements.gifPreviewDialog.addEventListener("close", () => {
  elements.gifPreviewDialogImage.removeAttribute("src");
  elements.gifPreviewDialogDownload.removeAttribute("href");
  if (gifPreviewObjectUrl) URL.revokeObjectURL(gifPreviewObjectUrl);
  gifPreviewObjectUrl = null;
});
for (const input of [elements.start, elements.end]) {
  input.addEventListener("input", () => {
    const timestamp = Number(input.value);
    if (Number.isFinite(timestamp) && timestamp >= 0 && timestamp <= elements.video.duration) {
      elements.video.currentTime = timestamp;
    }
    clearResult();
    clearError();
    updateClipState();
  });
}
function setBothClipPointsAtPlayhead() {
  const duration = Number.isFinite(elements.video.duration) ? elements.video.duration : recordedDuration;
  if (!Number.isFinite(elements.video.currentTime) || !Number.isFinite(duration)) return;
  const timestamp = Math.max(
    0,
    Math.min(
      Math.round(elements.video.currentTime * 10),
      Math.floor(duration * 10),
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

  const duration = Number.isFinite(elements.video.duration) ? elements.video.duration : recordedDuration;
  if (!Number.isFinite(duration) || duration <= 0) return;
  event.preventDefault();
  const direction = event.key === "ArrowLeft" ? -1 : 1;
  const input = event.shiftKey ? elements.end : elements.start;
  const other = event.shiftKey ? elements.start : elements.end;
  const current = Math.round(Number(input.value) * 10);
  const otherTime = Math.round(Number(other.value) * 10);
  const max = Math.floor(duration * 10);
  const lower = event.shiftKey ? otherTime + 1 : 0;
  const upper = event.shiftKey ? max : otherTime - 1;
  if (!Number.isFinite(current) || !Number.isFinite(otherTime) || lower > upper) return;
  const next = Math.min(upper, Math.max(lower, current + direction));

  if (next === current) return;
  input.value = (next / 10).toFixed(1);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});

window.addEventListener("beforeunload", () => {
  clearInterval(recordingTimer);
  captureStream?.getTracks().forEach((track) => track.stop());
  if (recordedUrl) URL.revokeObjectURL(recordedUrl);
  if (gifUrl) URL.revokeObjectURL(gifUrl);
});
