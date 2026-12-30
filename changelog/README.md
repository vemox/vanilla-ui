# Changelog

One file per package version, in two folders that never mix:

| Folder | What goes in | Who writes it |
|---|---|---|
| `components/` | changes to the library | component maintainer |
| `docs/` | changes to the documentation site | docs maintainer |

## Which file to write in

Read `version` in `package.json`.

1. If your folder has no file for that version and the version is not published yet, create it.
2. If that version is already there with a date (it is published), write in the **next** version: `0.1.1` becomes `0.1.2`
   (or `0.2.0` for a breaking change before 1.0). Use the file if it exists, else create it.

A file without a date is the coming version. There is at most one in each folder.

```
---
version: 0.1.2
---
One or two sentences on the release.

### Added

- What a user can now do.
```

Headings: `Added`, `Changed`, `Fixed`, `Removed`, `Security`.

## CHANGELOG.md

It is generated from `components/`, because npm, JSR and the release workflow read it. Never edit it by hand.

    node changelog/sync.mjs           write CHANGELOG.md
    node changelog/sync.mjs --check   check the folder; runs with the site tests

## On release

1. Raise the version. UI: `npm run release:version -- 0.1.2`, then `node changelog/sync.mjs`, which copies the date into the
   file. Charts: add `date: YYYY-MM-DD` to the file, raise the version in `package.json` and `jsr.json`, then run the sync.
2. If `docs/<version>.md` belongs to the release, add the same `date` to it.
