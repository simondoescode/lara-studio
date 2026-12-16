# Changelog

## Unreleased

- Renamed the project to Lara Studio. The repository is now `simondoescode/lara-studio` and the hosted editor has moved to https://simondoescode.github.io/lara-studio/.
- On first visit to the new address, the hosted editor copies saved workspaces, drafts, history, assets and visual test baselines from the old `/larapaper-plugins/` address in the same browser. Existing data at the new address is never overwritten.

## 1.0.0 — release candidate

The first planned public editor release. The v1.0 tag and production release are gated on passing CI and hosted smoke testing.

- Browser-based PHP/Blade rendering, offline PWA and local folder workspaces.
- Fixture management, starter templates, shared markup, visual settings editor and component/data authoring tools.
- ImageMagick WebAssembly, grayscale and e-ink comparison, generic device profiles and overflow inspection.
- Transform playground, validation, scenario testing, visual regression and TRMNL time simulation.
- Command palette, plugin tabs, workspace search and portable asset insertion.
- First-run onboarding, getting-started documentation and two credential-free example recipes.

Known limitations: browser rendering is not pixel-identical to native screenshots; remote images need CORS; generic device profiles are simulations; visual regression baselines and libraries are browser-local. No direct server integration.
