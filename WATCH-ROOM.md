# Msg watch rooms

This is a local prototype in D:\Skydive\msg-main, not deployed. The live Msg site has not been changed. The local index has a Watch room link; Back to Msg goes to https://5ivesaw.github.io/msg/.

## Try locally
In this folder run: node watch-server.js
Open http://127.0.0.1:3000/watch.html in two tabs. Create a room and copy its link to the second tab. Load a supported URL; each viewer clicks Open video. Use room controls to play, pause and seek. Stop the server with Ctrl+C in its terminal.

## Media and privacy
YouTube embeds and direct HTTPS MP4, WebM, Ogg or M4V files may play when providers and browsers permit it. HiAnime pages, arbitrary webpages, protected streams and DRM are not supported.
The server does not relay video: each viewer contacts the provider after opening it. Providers can see viewer connections. Sync is approximate; autoplay and embed restrictions may prevent playback.
Anyone with a room link can control playback and read or send chat. Chat is not end-to-end encrypted. Rooms and messages are in memory and disappear on restart.

## Hosting and integration
GitHub Pages cannot run this Node service or proxy its API. A Node-capable host and HTTPS reverse proxy are needed for others to join. The server binds to 127.0.0.1:3000 by default; PORT and HOST can be set in the environment.
Set PUBLIC_ORIGIN to the exact HTTPS origin, for example https://example.com, with no path or trailing slash. Serve the modified Msg site on the same origin.
Route /watch.html, /watch.css, /watch.js, /api/rooms and its subpaths to the Node service. Disable buffering for server-sent events and allow long-lived connections. The browser uses root-relative /api paths.
Update the index Watch room link to the deployed watch URL if needed. The standalone server serves only watch assets, not the original site.
This is a single-process prototype, not a hardened public service. It has no account system, moderation, persistence or multi-instance coordination. Behind a proxy the basic rate limit sees the proxy address; configure appropriate limits there.

## Tested
Local two-tab chat and sync were exercised with a direct MDN MP4 and an embeddable YouTube video, including pause and end/replay. Hosting, live-site integration and other providers have not been tested.