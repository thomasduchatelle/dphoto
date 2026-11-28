# 07 — List medias by tag ordered by date DESC

Status: ready

## Description

`FindMediasByTag` (and the `GET /api/v1/owners/{owner}/tags/{tag}/medias` endpoint it backs) currently returns medias in an **arbitrary order**, not newest-first. The `MediaByTagIndex` GSI sorts on `MediaByTagSK = MEDIA#{MediaId}`, so the query comes back ordered by media id, and the reader does no re-sort. This is inconsistent with the album media grid — which the Tags page reuses — where medias are date-ordered. As tags accumulate medias, the Tags page will show them in a meaningless order.

Make the list-medias-by-tag result ordered by **media date, descending** (newest first), matching the album grid.

Two parts, because the current `KEYS_ONLY` GSI + `BatchGetItem` reader loses any query order during the metadata batch-read:

- **GSI sort key**: carry the media datetime in the GSI sort key so the index itself is date-ordered — e.g. `MediaByTagSK = MEDIA#{DATETIME}#{MediaId}`, mirroring the `AlbumIndex` SK (`MEDIA#{DATETIME}#{ID}`). Scan the index backwards (or reverse) for DESC. The datetime must be derivable at tag-write time (it is on the media `#METADATA`).
- **Reader**: `FindMediasByTag` batch-reads `#METADATA` rows, whose return order is not guaranteed. Preserve the date-DESC order regardless of batch-read order — simplest is to sort the final `[]*MediaWithAlbum` by media date DESC before returning (a stable tiebreak on media id keeps it deterministic).

This touches the persistence design from `02.1` (not yet merged) — prefer folding the corrected SK into that story if it lands first; otherwise amend here. See `specs/2026-11-media-tagging/design.md` (Data model) and `DATA_MODEL.md` (`MediaByTagIndex`).

Load the `go` and `cdk` skills.

## Dependencies

Builds on `02.1` (backend tagging persistence + GSI).

## Acceptance criteria

- `FindMediasByTag` returns medias ordered by media date, descending; ties broken deterministically (e.g. by media id).
- `GET /api/v1/owners/{owner}/tags/{tag}/medias` returns the array newest-first.
- The ordering holds across albums and is independent of `BatchGetItem` return order.
- `MediaByTagSK` carries the datetime; `DATA_MODEL.md` and the GSI definition (CDK construct and the legacy Go helper, while dual-maintained) reflect the new SK.
- Covered by a Go table-driven test asserting the date-DESC order (including the batch-read-order-independence).

## Out of scope

- Pagination / cursors for the Tags page.
- Changing the DTO shape or the endpoint contract (order only).
- Ordering of the distinct-tags enumeration (story 05).
