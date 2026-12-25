# Packaging

What the release scripts in `scripts/` need to build an installer:

- `windows/` holds the Inno Setup script and the pinned Windows runtime downloads.
- `macos/` and `windows/` each have an `UPDATE-TESTING.md`, for testing an update by hand.
- `bundled-plugins.json` lists plugins shipped inside the installer. This fork ships none.
- `release-notes-prompt.md` says how release notes are written.
