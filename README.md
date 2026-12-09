# gifyt

Turn a video into a GIF in your browser. Free, private, and hosted as a static
GitHub Pages site.

## Use

Open `index.html` from a local web server or publish the repository with GitHub
Pages. Choose a local video, or paste a direct URL to a video file hosted with
CORS enabled. Remote files are fetched into a browser-local Blob before
playback and conversion; downloads are limited to 500 MB. Set the start and end
times, preview the clip, select a GIF resolution, color quality, and frame
rate, then create and download your GIF. Use the video timeline and **Set
start** / **Set end** to place trim points at the current playhead position.

The interface uses Tailwind CSS. Its compiled stylesheet is checked in so
GitHub Pages can serve the site without a build step. To rebuild it after
changing styles, run `npm install` and `npm run build:css`. The theme follows
your browser's light/dark preference by default; choose System, Light, or Dark
in the header to change it.

The app processes video on your device; it does not upload your files. Clips
are limited to 30 seconds to keep browser memory and processing time
reasonable. The GIF encoder, [gifenc](https://github.com/mattdesl/gifenc), is
MIT-licensed and loaded from the version-pinned unpkg CDN.

### Platform links

This static, browser-only app accepts direct video file URLs, not platform
watch pages. The browser must be allowed to fetch the file by its host's CORS
policy; downloading to a local Blob does not bypass that restriction or extract
streams from services such as YouTube. Use a local video file you have
permission to use, or a direct video URL whose host allows cross-origin access.
