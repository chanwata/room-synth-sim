# ADR-0006: Project packages and recovery

## Status

Accepted

## Decision

- `.roomsynth` is a ZIP container with a versioned manifest, project snapshot, session metadata, four files per history session, and content-addressed assets.
- Package compression and expansion run in a dedicated Worker.
- Assets are deduplicated by SHA-256 and verified again during import.
- Import rejects absolute paths, parent traversal, backslashes, excessive file counts, excessive expanded size, invalid projects, missing assets, and hash mismatches.
- Project schema migration is centralized before current-schema validation. Schema 0 projects without asset descriptors migrate to schema 1.
- IndexedDB stores current projects and up to ten recovery snapshots per project.
- Autosave uses a 1.5 second debounce with a 5 second maximum wait. Manual save, load, package export/import, and recovery remain available.
- A production service worker caches visited same-origin GET resources for offline reuse.

## Consequences

Project exchange is portable and does not trust ZIP paths or asset bytes. Packaging large projects does not block React rendering. Recovery is local to the browser profile, while `.roomsynth` remains the explicit portable backup.
