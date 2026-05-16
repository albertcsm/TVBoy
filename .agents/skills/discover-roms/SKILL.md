---
name: discover-roms
description: Discover ROM files in this Samsung TV Tizen web app and update project metadata. Use when Codex is asked to add, discover, scan, import, or sync ROMs from the `roms/` directory, update `roms/manifest.json`, or keep `tizen_web_project.yaml` aligned with ROM and cover assets.
---

# Discover ROMs

## Overview

Use this skill as a prompt wrapper for ROM library maintenance in this Tizen Game Boy app. Do the discovery manually with normal repo tools; do not rely on a bundled script.

## Workflow

1. List files under `/roms/` with `rg --files roms` or `ls roms`.
2. Treat `.gb`, `.gbc`, and `.sgb` files as ROM candidates.
3. Compare ROM candidates against `roms/manifest.json` by the `path` field.
4. Note some ROMs may have multiple versions or variants (e.g. "Super Mario Land 2" and "Super Mario Land 2 DX").
5. Add missing ROM entries to `roms/manifest.json`.
6. If a cover image with the same basename exists (`.png`, `.jpg`, `.jpeg`, or `.webp`), add it as `cover`.
7. There are some fan made ROM that has base filename ends with `-dx`, or `-dx` with version tag, e.g. `-dx-v1.2.3`. Remove these suffixes for the `name` field, and if not perfect cover image matches, use the one for the base filename.
8. Fill `released`, `genre`, and `tags` for every new ROM entry. Prefer reliable local context first; if the metadata is not already obvious from the existing manifest or filename, look it up from a reputable game database/source before editing.
9. Do not add `description`, `platform`, or `theme` fields. Theme is derived in app code from the game name.
10. Preserve existing manifest metadata for known games, don't modify them.
11. Add only metadata that is known, explicitly provided, or verified. Avoid inventing release years, genres, or tags.

## Manifest Shape

Use this shape for newly discovered ROMs:

```json
{
  "name": "Readable Game Name",
  "path": "roms/game-file.gb",
  "cover": "roms/game-file.png",
  "released": "1990",
  "genre": "Puzzle",
  "tags": ["Puzzle", "Action", "1 Player"]
}
```

Omit `cover` when there is no matching cover asset.
