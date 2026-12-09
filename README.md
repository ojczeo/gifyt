# gifyt

Turn a video into a GIF in your browser. Free, private, and hosted as a static
GitHub Pages site.

## Use

Open `index.html` from a local web server or publish the repository with GitHub
Pages. Choose a local video, or paste a direct URL to a video file hosted with
CORS enabled. Set the start and end times, preview the clip, select a GIF
resolution and color quality, then create and download your GIF.

The app processes video on your device; it does not upload your files. Clips
are limited to 30 seconds to keep browser memory and processing time
reasonable. The GIF encoder, [gifenc](https://github.com/mattdesl/gifenc), is
MIT-licensed and loaded from the version-pinned unpkg CDN.

### YouTube

YouTube links cannot be exported directly by this static, browser-only app.
Browsers prevent pages from reading video frames from YouTube's cross-origin
player, so neither preview capture nor GIF encoding can access those pixels.
Use a local video file you have permission to use, or a direct video URL whose
host allows cross-origin access.
