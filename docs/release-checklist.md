# Release checklist

Releases publish themselves. In a pull request:

1. Set the new version in `editor/release.mjs`.
2. In `CHANGELOG.md`, rename `## Unreleased` to the version and date, such as `## 1.1.0 — January 2027`. That section becomes the release notes.

When it is merged, the Pages workflow deploys the site and then publishes the GitHub release and its tag. Merges that leave the version alone publish nothing, and an existing release is never changed.

Before publishing a release:

- [ ] Pull request build passes (PHP, editor and hosted tests, WASM/native comparison, production build).
- [ ] Example recipes render in every layout and fixture.
- [ ] Hosted browser smoke test passes against the production bundle.
- [ ] Review public fixtures for personal information and credentials; confirm distribution licence and attribution before inviting external contributions.
- [ ] Manually check desktop and mobile onboarding, dark mode, offline reload, ZIP round trip, folder save conflicts, and image capture.
- [ ] Merge to main; verify the GitHub Pages deployment and installed PWA update.
- [ ] Check that the GitHub release appeared with the right notes.

The release does not require a LaraPaper server or Docker. Do not clear workspace data during update testing without a backup.
