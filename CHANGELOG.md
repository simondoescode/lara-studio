# Changelog

## Unreleased

- **Examples come from the plugin gallery.** Daily Brief and Energy Dashboard moved there, so Studio no longer includes any plugins and a new workspace starts empty. Saved workspaces keep their copies, and unsaved edits to the old examples get their files back.
- The start screen suggests gallery plugins you can import with one click.
- **Back and Forward work inside the editor.** They move between the files you opened, and Back closes the start screen, gallery, dialogs and the phone file drawer instead of leaving the page. On a phone, Back returns from code to the preview.
- Preview updates no longer add hidden steps to the Back button.
- A refresh keeps the gallery, start screen or GitHub repository you had open, and code or preview on a phone. `?screen=gallery` links straight to the gallery.
- Back waits while an import or save is running. Plugins you have since deleted or renamed are passed over.
- The browser tab shows the plugin's name.
- The local preview server warns before closing a page with unsaved drafts.

## 1.0.0 — December 2026

The first public release.

### Since the release candidate

- **Plugin gallery.** Browse ready-made plugins as cards with a thumbnail, icon and description, and import the ones you want. They come from [lara-studio-plugins](https://github.com/simondoescode/lara-studio-plugins), so new plugins appear without a Studio update.
- **Icon and details.** Give a plugin an icon from a built-in set or your own image, a thumbnail taken from the preview, a description and categories. They are included in exports.
- **New plugin** lets you pick an icon or start from a gallery plugin, and the first-plugin checklist has a step for the icon and description.
- Family Calendar, Google Photos and Home Assistant moved from the starter files to the gallery. Saved workspaces keep their copies. Daily Brief and Energy Dashboard stay built in.
- **Open from GitHub** shows cards for repositories whose plugins have an icon or thumbnail.
- **Open from GitHub.** Paste a public repository, folder, branch or file link, choose from the Blade plugins it contains and open them in your workspace. Imported plugins remember their source, and `?repo=owner/repository` links open the same picker for other people.
- Templates can use LaraPaper's `<x-trmnl::…>` components, and `$config` is filled from the defaults in `settings.yml`. Imported plugins that use these components start with the bundled TRMNL 3.4.7 framework.
- A start screen replaces the four-step text tour, with a short checklist that follows your first plugin from sample data to export.
- Starter templates are shown as pictures.
- The display toolbar has one button per layout plus **All**, in place of Single/Compare and Size. The editor has one header row instead of three.
- **Export** is in the top bar and offers to save drafts first. **Save all** (Ctrl/Command+Shift+S) saves every draft, including files that are not open.
- Drop a ZIP anywhere in the window to import it. ZIPs downloaded from GitHub open every plugin they contain.
- Recipes with an empty `static_data` value, as exported by TRMNL for polling plugins, can be imported.
- The theme switch and **Reload app** moved from the sidebar to the activity rail, Studio settings and the Workspace menu.
- Renamed the project to Lara Studio. The repository is now `simondoescode/lara-studio` and the hosted editor has moved to https://simondoescode.github.io/lara-studio/.
- On first visit to the new address, the hosted editor copies saved workspaces, drafts, history, assets and visual test baselines from the old `/larapaper-plugins/` address in the same browser. Existing data at the new address is never overwritten.

### In the release candidate

- Browser-based PHP/Blade rendering, offline PWA and local folder workspaces.
- Fixture management, starter templates, shared markup, visual settings editor and component/data authoring tools.
- ImageMagick WebAssembly, grayscale and e-ink comparison, generic device profiles and overflow inspection.
- Transform playground, validation, scenario testing, visual regression and TRMNL time simulation.
- Command palette, plugin tabs, workspace search and portable asset insertion.
- First-run onboarding, getting-started documentation and two credential-free example recipes.

Known limitations: browser rendering is not pixel-identical to native screenshots; remote images need CORS; generic device profiles are simulations; visual regression baselines and libraries are browser-local. No direct server integration.
