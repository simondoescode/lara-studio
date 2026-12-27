<div align="center">

# Lara Studio

**Write, preview and test e-ink dashboard plugins right in your browser.**

A browser-based editor for LaraPaper Blade plugins on TRMNL-compatible e-ink displays.<br>
Real PHP 8.4 and Laravel Blade run in the page. You don't need Docker, a server or any setup.

[![Open the editor](https://img.shields.io/badge/Open_the_editor-simondoescode.github.io%2Flara--studio-c2410c?style=for-the-badge)](https://simondoescode.github.io/lara-studio/)

[![Pages build](https://github.com/simondoescode/lara-studio/actions/workflows/pages.yml/badge.svg)](https://github.com/simondoescode/lara-studio/actions/workflows/pages.yml)
[![License: GPL v3](https://img.shields.io/badge/license-GPL--3.0--only-blue)](LICENSE)
![Version](https://img.shields.io/badge/version-1.0_RC-orange)
![PHP 8.4 in WebAssembly](https://img.shields.io/badge/PHP_8.4-in_the_browser-777bb4)
![Works offline](https://img.shields.io/badge/PWA-works_offline-success)

[Getting started](docs/getting-started.md) · [User guide](docs/user-guide.md) · [Changelog](CHANGELOG.md)

<img src="docs/images/workbench.png" alt="Lara Studio editing the Family Calendar plugin, with Blade code on the left and a live 800 × 480 e-ink preview on the right" width="900">

</div>

## Why Lara Studio?

Building a plugin for an e-ink dashboard usually means a slow loop: edit the template, push it to your server, wait for the device to refresh, squint at the result, repeat. Lara Studio moves that loop into a single browser tab. You type Blade on the left and see exactly how it will render on the right, at native resolution and in the display's four shades of grey, across every layout size at once.

## Features

- 🖥️ **Live Blade preview.** Real PHP 8.4 and Laravel Blade run in a browser worker, so the preview updates as you type.
- 🧱 **LaraPaper components.** `<x-trmnl::…>` Blade components and `$config` defaults work as they do on LaraPaper.
- 🎨 **True e-ink simulation.** ImageMagick (WebAssembly) reproduces 2-bit, four-shade output with optional dithering. Export the result as a PNG.
- 🧩 **All four layouts side by side.** Full screen, half vertical, half horizontal and quadrant, with overflow detection for each.
- 🧪 **Sample data and fixtures.** Switch between saved JSON states (busy week, empty album, missing data) to check edge cases.
- ⚙️ **Transform playground.** Run JavaScript transforms in a sandbox with mocked or live HTTP requests and a built-in request inspector.
- ✅ **Validation and visual regression.** Check JSON, YAML, JavaScript and every Blade layout, then save screenshot baselines and diff later changes.
- 📝 **Visual settings editor.** Build custom form fields without hand-writing YAML, and preview the settings form.
- 🐙 **Open from GitHub.** Paste a link to a public repository and pick from the Blade plugins inside it. Share links open the same plugin for others.
- 📦 **Import and export recipe ZIPs.** Bring in existing recipes and export ready-to-import ones, including all sample states.
- 💾 **Your files, your choice.** Work in browser storage, or open a local folder in Chrome or Edge and save straight to disk.
- ⚡ **A proper workbench.** Command palette, workspace search and replace, file tabs, version history, starter templates, and light and dark themes.
- 📴 **Installable and offline.** After the first visit, the app works without an internet connection.

## Screenshots

<img src="docs/images/start-screen.png" alt="The start screen with New plugin, Plugin gallery, Open from GitHub, Import ZIP and Open folder beside the example plugins" width="900">

<img src="docs/images/plugin-gallery.png" alt="The plugin gallery with thumbnail cards for Family Calendar, Google Photos and Home Assistant, two of them selected" width="900">

<table>
<tr>
<td width="50%"><img src="docs/images/compare-eink.png" alt="Compare view showing the Family Calendar in all four layout sizes with 2-bit e-ink rendering"></td>
<td width="50%"><img src="docs/images/dark-mode.png" alt="Lara Studio in dark mode with the e-ink preview and its PNG export button"></td>
</tr>
<tr>
<td align="center"><b>All layouts</b>: every size in 2-bit e-ink</td>
<td align="center"><b>Dark mode</b>, with one-click PNG export</td>
</tr>
</table>

## Quick start

1. **[Open the editor](https://simondoescode.github.io/lara-studio/).** The first load downloads the PHP runtime, which takes a few seconds.
2. On the start screen, import a suggested gallery plugin, or choose **New plugin**, **Plugin gallery** or **Open from GitHub**.
3. Edit the Blade template or the sample JSON and watch the preview update.
4. Switch **Rendering** to **2-bit e-ink** and click **All** to see every layout size.
5. Open **Problems** and run **Validate plugin**, then click **Export** and import the recipe into LaraPaper.

The [getting-started guide](docs/getting-started.md) walks through this in more detail.

## Plugin gallery

**Plugin gallery** on the start screen shows ready-made plugins with a thumbnail, an icon and a description. Tick the ones you want and choose **Import**. They come from [lara-studio-plugins](https://github.com/simondoescode/lara-studio-plugins), so new ones appear without a Studio update.

| Plugin | What it shows |
| --- | --- |
| **Family Calendar** | Today's events, an hourly forecast and upcoming events, from a Google Calendar iCal feed and Open-Meteo. |
| **Google Photos** | A photo from a shared album, chosen by a JavaScript transform. |
| **Home Assistant** | Selected sensor readings in a responsive grid. |
| **Daily Brief** | A sample agenda to learn from. No setup. |
| **Energy Dashboard** | A sample energy chart to learn from. No setup. |

[Setup steps and how to add your own plugin](https://github.com/simondoescode/lara-studio-plugins#readme) are in that repository. No plugins are built into Studio itself. Offline, use **New plugin** and its starter templates.

## Share your plugin

Add a link to your plugin's README so anyone can try it in the browser:

```md
[![Open in Lara Studio](https://img.shields.io/badge/Open_in-Lara_Studio-ad4518)](https://simondoescode.github.io/lara-studio/?repo=owner/repository)
```

Add a folder after the repository name for one plugin out of several, such as `?repo=owner/repository/plugins/clock`. Include a JSON file in `fixtures/` so the preview has data to show. Add an icon and a thumbnail with **Icon and details** in the plugin's **⋯** menu, and people see picture cards instead of a list.

## Run it locally

```sh
composer install
npm ci --prefix editor && npm test --prefix editor && npm run build --prefix editor
npm ci --prefix hosted && npm test --prefix hosted && npm run build --prefix hosted
python -m http.server 8080 --directory hosted/dist
```

Then open [http://localhost:8080](http://localhost:8080). To host your own copy, enable **GitHub Actions** under **Settings → Pages** and run the **Lara Studio on Pages** workflow on `main`.

## Good to know

- Browser rendering is close to the device output, but it isn't pixel-identical to a native screenshot. Always do a final check on LaraPaper or your device.
- **Open from GitHub** works with public repositories and Blade templates. For a private repository, open a local clone as a folder. Liquid plugins are recognised but can't be opened yet.
- Remote images need CORS permission to show up in e-ink captures.
- Browser workspaces live in your browser profile. Use **Back up workspace** before clearing site data or switching browsers.

## Documentation

- [Getting started](docs/getting-started.md): a short first-plugin walkthrough
- [User guide](docs/user-guide.md): every feature in detail
- [Framework compatibility](docs/framework-compatibility.md)
- [Studio design system](docs/studio-design-system.md)
- [Changelog](CHANGELOG.md)

## License

Licensed under the GNU General Public License v3.0 only. See [LICENSE](LICENSE).

Lara Studio is an independent project. It is not affiliated with or endorsed by LaraPaper or TRMNL; those names are used only to describe compatibility.
