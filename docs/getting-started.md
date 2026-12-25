# Getting started with Lara Studio

The editor is a browser-first workspace for **Blade** plugins. It runs a local PHP/Blade runtime in the hosted PWA and does not require Docker or access to your LaraPaper server.

## Build your first plugin

1. Open the hosted editor at [GitHub Pages](https://simondoescode.github.io/lara-studio/).
2. On the start screen, choose **Daily brief** or **Energy dashboard**, create a **New plugin** from a starter, or import one from the **Plugin gallery** or with **Open from GitHub**. The **Your first plugin** checklist in the sidebar walks through the steps below.
3. Open **Sample JSON** and change a value. The display updates from the draft.
4. Edit **Blade** and use **Components**, **Data explorer** or **Assets**. Shared styles and markup belong in **Shared**.
5. Choose **All** in the display toolbar for all four layouts, then change Rendering to 2-bit e-ink.
6. Open **Problems → Validate plugin** and **Test results**; inspect results and save screenshot baselines if useful.
7. Click **Export**. If you have unsaved drafts, choose **Save and export**. In LaraPaper import the recipe and verify the configured data strategy, layout and physical device output.

## Workspace choices

- Browser: imported and created plugins, drafts and saves live in browser storage. Back up saved files from Workspace before clearing site data or changing browsers.
- Local folder: supported Chromium desktop browsers can read and write a selected plugin folder or workspace. External changes can cause save conflicts. Keep backups.
- ZIP: portable recipe archive of saved Blade, settings, transforms and fixtures; browser-only screenshot baselines, asset libraries and version history are not included. Embedded assets in saved Blade are included.
- GitHub: copies plugins from a public repository into the open workspace. Changes stay in your workspace and are not sent back.
- Hosted PWA: install from your browser if offered. Initial runtime download and offline caching require internet. Live APIs and remote images may still require internet and CORS permission.

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| Ctrl/Command+K | Command palette |
| Ctrl/Command+Shift+F | Search workspace |
| Ctrl/Command+S | Save the open file |
| Ctrl/Command+Shift+S | Save all files |
| Ctrl/Command+F | Search in code editor |

## Example recipes

Daily brief demonstrates shared styles, arrays, empty states and size-aware layout. Energy dashboard demonstrates nested metrics, bar charts and missing data. All data is fictional and neither example needs API credentials. Existing workspaces are not overwritten: open the start screen (Help) and choose Import Daily brief or Import Energy dashboard to add missing examples, or download [Daily brief](https://simondoescode.github.io/lara-studio/examples/example-daily-brief.zip) and [Energy dashboard](https://simondoescode.github.io/lara-studio/examples/example-energy-dashboard.zip) and import their ZIPs.

## Troubleshooting

- **Preview error:** inspect the editor footer, correct invalid JSON or Blade, and retry.
- **Image capture failure:** remote assets may lack CORS headers; embed a small local image instead. Browser capture is an approximation of native Chromium/e-ink output.
- **Save conflict:** preserve your draft, reload the folder and reconcile changes.
- **GitHub limit reached:** GitHub allows 60 anonymous requests an hour from one connection. Wait for the time shown, or download the repository from GitHub and import the ZIP.
- **Imported plugin shows warnings or looks empty:** the repository has no sample data. Add JSON that matches what the plugin polls under **Sample JSON**.
- **Stale PWA:** use Reload app in the Workspace menu. Do not clear site data without a backup.
- **Clock simulation:** changes the TRMNL timestamp, not the operating-system clock.
- **API failures:** test fixture error payloads first; actual live transform requests are optional and subject to browser network restrictions.

Only open trusted Blade and transform code. Never put API secrets or personal calendar data in public recipes or shared fixtures. No direct LaraPaper server integration is included in v1.0.

See the [full README](../README.md) for development and feature details.
