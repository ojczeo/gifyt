# gifyt

[![image](screenshot-gifyt.png)](https://ojczeo.github.io/gifyt/)
## [App](https://ojczeo.github.io/gifyt/)

Turn a video into a GIF in your browser. Free, private, and hosted as a static
GitHub Pages site. No watermark or account is required; local files are
processed on your device. The app has no in-app analytics. Browser history,
remote video hosts, and a user-selected proxy may still retain their own
records, so gifyt cannot promise a zero digital footprint.

## Use

Open `index.html` from a local web server or publish the repository with GitHub
Pages. Choose a local video, paste a direct URL to a video file hosted with CORS
enabled, or select **Video page (yt-dlp)** to download from a supported video
site. Video page downloads run in your browser through
[yt-dlp-wasm](https://github.com/Project516/yt-dlp-wasm) and a CORS proxy; they
require a modern browser with JSPI support. Configure a proxy to allow this
site's origin; the community demo proxy may only allow its own site. A proxy
can see the links you submit. For better privacy and reliability, configure
your own proxy using the
[yt-dlp-wasm proxy instructions](https://github.com/Project516/yt-dlp-wasm/tree/master/packages/cors-proxy).
Use **Check proxy** to verify that it is reachable and allows this site's CORS
origin before downloading. The app recommends a compatible proxy rather than
browser extensions that disable CORS protections.
Downloads are limited to 500 MB. Set the start and end times, preview the clip,
select a GIF resolution, color quality, and frame rate, then create and download
your GIF. Use the video timeline and **Set start** / **Set end** to place trim
points at the current playhead position, then **Play preview** to replay the
selected range. Use **Left** / **Right** to adjust the start by 0.1 seconds, or
**Shift+Left** / **Shift+Right** to adjust the end. **S** sets the start,
**E** the end, **D** sets both to the playhead, **P** toggles playback, and **L**
toggles looping. **Original video properties** shows the source file's name,
type, size, dimensions, duration, and estimated frame rate. Common containers
such as MP4, WebM, MOV, MKV, AVI, WMV, FLV, OGV, 3GP, MPEG, and TS can be selected;
actual playback depends on the codecs
supported by the browser, with MP4 (H.264) and WebM working in the most browsers.
Available GIF frame rates are limited to the source video's estimated frame rate.
The preview loops by default; uncheck **Loop preview** to stop at the trim point,
or use **Stop preview** to pause it immediately.
The last selected resolution, color quality, and frame rate are remembered in
this browser. Check **Save generated GIF in my local gallery** to keep a GIF in
this browser's local storage; clearing this site's browser data may delete saved
GIFs. Use **Clear gallery** to remove them. Click a saved GIF thumbnail to
preview it in a popup. New GIFs open in the same popup with a download link;
the support prompt appears there too unless you previously dismissed it. Close
the popup with its close button, **Escape**, or by clicking the backdrop. The
checkbox choice is stored locally.

### Advanced: remote video URLs

For a direct video URL, use a public URL to the video file itself (not a page).
The video host must return an `Access-Control-Allow-Origin` header that permits
the deployed app's origin (`https://ojczeo.github.io` for this repository; use
your own published origin for a fork). The app downloads the file in the browser,
up to 500 MB; no proxy is needed.

For a video page, choose **Video page (yt-dlp)** and configure an HTTPS CORS
proxy that allows the app's origin. Use **Check proxy** before downloading. The
proxy relays requests and can see submitted links, so only use one you trust.
See the [yt-dlp-wasm proxy setup instructions](https://github.com/Project516/yt-dlp-wasm/tree/master/packages/cors-proxy).

The interface uses Tailwind CSS. Its compiled stylesheet is checked in so
GitHub Pages can serve the site without a build step. To rebuild it after
changing styles, run `npm install` and `npm run build:css`. The theme follows
your browser's light/dark preference by default; choose System, Light, or Dark
in the header to change it.

The site includes a web app manifest and service worker. After its first successful
visit, the app shell and GIF encoder are cached for offline use. Offline conversion
of already local videos works without a network connection; URL downloads and
video-page extraction still require network access and, when applicable, a
compatible CORS proxy.

### Chrome extension

The `chrome-extension` folder contains a Manifest V3 version for capturing a
video playing in a browser tab. Load that folder as an unpacked extension from
`chrome://extensions`; see its README for details. Chrome asks you to choose
the tab to capture. The selected tab is recorded silently for up to 30 seconds,
then trimmed and converted to a GIF locally in your browser.

Local video files are processed on your device and are never uploaded. Video
page downloads are relayed through the configured proxy before processing
locally. Clips are limited to 30 seconds to keep browser memory and processing
time reasonable. The GIF encoder, [gifenc](https://github.com/mattdesl/gifenc),
is MIT-licensed and vendored locally in `chrome-extension/vendor/gifenc.js`
for offline use.
[yt-dlp-wasm](https://github.com/Project516/yt-dlp-wasm) is loaded from
jsDelivr at version 0.8.0 under the AGPL-3.0-or-later license.

### Platform links

Use video downloads only when you have permission and in accordance with the
source site's terms. Direct video file URLs still require the host to allow
cross-origin requests. Video page downloads require a compatible yt-dlp-wasm
site extractor and proxy; some sites may refuse requests, and YouTube may not
work through datacenter-hosted proxies.
