# Tide16 Remote

A lightweight, self-hosted web app for controlling a [miniDSP Tide16](https://www.minidsp.com/products/tide-series/tide16) from your phone — presets, scenes, sources, volume, mute, Dirac Live toggles, Bluetooth pairing, and live output metering — plus a full diagnostic **Status** page that exercises just about every read endpoint the Tide16's [WebSocket API](https://docs.minidsp.com/product-manuals/tide16/websocket-api/index.html) exposes.

No app store, no account, no cloud dependency. It's six static files talking directly to your Tide16 over your local network. "Add to Home Screen" on your phone and it behaves like a real app.

<p>
  <img src="docs/screenshot-control.png" height="1315" alt="Control page">
</p>
<p>
  <img src="docs/screenshot-status.png" height="2000" alt="Status page">
</p>

## Why this exists

The Tide16's WebSocket API (port 5555) is genuinely capable — presets, scenes, real-time volume/mute, per-channel metering, Dirac state, Bluetooth, speaker config, and a full notification stream for staying in sync. But there's no first-party mobile control surface for it yet, and a lot of the community's momentum has gone toward Home Assistant integrations, which are great but can be a heavier lift if you just want a fast, dedicated remote on your phone.

This is the "I just want buttons that work" version. If you're already deep into Home Assistant, this project's `tide.js` client is also a reasonably clean reference for the API's request/response/notification shape if you're rolling your own integration.

## What it does

**Control page**
- Recall any preset or scene
- Switch input source directly
- Volume slider (dB) + mute, live-synced both directions
- Toggle Dirac Live processing, gain correction, and delay correction independently
- Bluetooth pairing mode
- Reboot / shutdown
- Live output level meter

**Status page**
- Coordinator state, wired IP
- Full stream/decoder properties (format, channel config, sample rate, speaker map)
- Dirac Live state including active measurement mode
- Complete output port → speaker mapping, including your custom port names
- Live per-output dB metering grid
- Bluetooth track info
- A raw, scrolling log of every notification the Tide16 broadcasts — useful for seeing exactly what's firing when you're debugging your own automation

Everything updates live via the API's notification stream rather than polling, so changes made on the unit itself (or from Device Console, or from another instance of this app) show up immediately.

## A note on how this was built

I'm not a developer — this was built with AI assistance (Claude), including the hosting setup in `docs/persistent-hosting.md`, which documents the actual steps I followed and the real problems I ran into getting it running permanently on my own Mac. I tested everything myself against my own Tide16 before posting this, and it works, but I'm not in a position to guarantee the code meets a professional developer's standards or catch things a more experienced person would catch at a glance.

If you're comfortable reading through `tide.js`, `control.js`, and `status.js` yourself before running this on your network, I'd encourage it — it's six small, dependency-free files, nothing obfuscated, and nothing that reaches beyond your Tide16's local WebSocket API and your own filesystem. Contributions and corrections from people who actually know what they're doing are very welcome.

## Requirements

- A Tide16 on your local network with the WebSocket API reachable (default: port 5555)
- Something to host six static files on your network, reachable by your phone. A Mac, a Raspberry Pi, an old laptop — anything that can run a tiny web server 24/7 works.
- That's it. No build step, no dependencies, no framework.

## Quick start

1. Clone or download this repo.
2. Put the six files (`index.html`, `status.html`, `style.css`, `tide.js`, `control.js`, `status.js`) in one folder, all at the same level — no subfolders.
3. Serve that folder. The simplest way, for testing:
   ```
   cd tide16-remote
   python3 -m http.server 8080
   ```
4. On your phone (same WiFi network), open `http://<host-ip>:8080` in a browser.
5. Tap the ⚙ icon and set your Tide16's hostname or IP (defaults to `minidsp-tide.local`).
6. Optional: Safari/Chrome → Share → **Add to Home Screen** for an app-like icon.

For a permanent, always-on setup (survives reboots, no terminal window needed), see [`docs/persistent-hosting.md`](docs/persistent-hosting.md) — it walks through running this as a background service on macOS via `launchd`, including a real gotcha around macOS's protected folders (Desktop/Documents/Downloads) that will silently break this if you're not aware of it.

## How it talks to the Tide16

`tide.js` is a small `EventTarget`-based WebSocket client wrapping the documented request/response/notification protocol. It handles reconnection with backoff, and exposes a promise-based `request()` method plus typed convenience wrappers for every endpoint used by the two pages. If you want to build your own page against the same API, this file is reusable on its own — it has no dependency on the rest of the app.

Full protocol docs: [docs.minidsp.com — Tide16 WebSocket API](https://docs.minidsp.com/product-manuals/tide16/websocket-api/index.html)

## Compatibility

Built and tested against Tide16 running Rev 1.13.4+ (main branch) and 1.2.4 Device Console. The WebSocket API itself is documented as stable across recent firmware; if you find an endpoint that's changed shape, please open an issue.

## Contributing

Pull requests welcome, especially from people who know what they're doing — additional endpoint coverage, bug fixes, better error handling, a proper build/packaging setup if there's interest. I'll do my best to review and merge but I'm learning as I go here too. Keep it dependency-free if possible; part of the point is that anyone can host this with nothing but a folder and a static file server.

## Support this project

This is free and always will be. If it saved you the trouble of building your own, and you'd like to say thanks, a coffee is appreciated but never expected:

[![Ko-fi](https://img.shields.io/badge/Ko--fi-Buy%20me%20a%20coffee-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/YOUR_KOFI_HANDLE)

## License

MIT — see [LICENSE](LICENSE). Do whatever you want with it.

## Disclaimer

Not affiliated with or endorsed by miniDSP. Tide16 is a product of miniDSP LLC. This project just talks to the documented API.
