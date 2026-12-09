# gifyt for Chrome

This Manifest V3 extension records a short, silent browser-tab capture and
converts it to a GIF locally. It works with video sites such as YouTube without
downloading their media files or sending video to a server.

## Install for testing

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode**.
3. Select **Load unpacked** and choose this `chrome-extension` folder.
4. Open the webpage with the video, then click the gifyt toolbar icon.
5. In Chrome's sharing prompt, choose the browser tab with the video and start
   playback. Return to the gifyt tab and stop recording when ready. Captures
   stop automatically after 30 seconds.
6. Trim the captured clip, use **Captured video properties** to inspect the
   recording, choose GIF settings, and download the result. Preview loops by
   default; uncheck **Loop preview** to stop at the trim point, or use **Stop
   preview** to pause immediately. Use **Left** / **Right** to adjust the start
   by 0.1 seconds, or **Shift+Left** / **Shift+Right** to adjust the end.
   **S** sets the start, **E** the end, **D** sets both to the playhead, **P**
   toggles playback, and **L** toggles looping. After creating a GIF, a preview
   popup opens with a download link and the support prompt unless it was
   previously dismissed. Close it with the close button, **Escape**, or by
   clicking the backdrop.

The browser's sharing prompt is required by Chrome. The extension captures the
selected tab's visible content (not the original media stream), records no
audio, and processes everything on-device. Keep the video visible in the tab
while recording. Video site terms and copyright still apply.

The extension does not download remote video URLs; it records a browser tab.
Use **Remote video URLs (advanced)** in the editor to open the web app's URL
mode and follow its CORS/proxy setup guide.
GIFs have no watermark, and captures are processed locally without an account.
The extension does not include analytics, but Chrome may retain browser history
or other records outside gifyt's control.

The GIF encoder is gifenc 1.0.3 (MIT); its license is in `vendor/LICENSE-gifenc.md`.
