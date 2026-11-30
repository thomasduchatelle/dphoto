# 08 — Tags are private to the media owner

Status: done

## Description

`GET /api/v1/owners/{owner}/albums/{folderName}/medias` returns the `tags` of every media to anyone who can list
the album, visitors of a shared album included. Tags belong to the owner of the media and must not be visible to
anyone else ([ADR-0007](../../../docs/adr/0007-tags-belong-to-the-media-owner-favourites-are-user-likes.md)).

Return `tags` only when the current user (from the authorizer context) is the owner of the album; omit the field
otherwise. See the Media DTO in `specs/2026-11-media-tagging/design.md` ("Client/server interface").

The rule is the same for `search-medias` (story 10): both lambdas share one conversion of the media to the DTO in
`api/lambdas/common`, so the rule cannot diverge between endpoints. Keeping it in the API layer is acceptable until
tags can be shared (`specs/2026-12-tag-sharing`), where it will depend on the user's permissions.

Relevant: `api/lambdas/list-medias/main.go`, `api/lambdas/common` (current user from the authorizer context).

Load the `go` and `expose-rest-api` skills.

## Dependencies

None.

## Acceptance criteria

- The owner of the album receives the `tags` of each media.
- Any other user (album visitor, with or without an owner of their own) receives no `tags` field.
- The rule is covered by a Go table-driven test (extract the conversion to the DTO into a testable function if needed).

## Out of scope

- Favorites (`favoritedBy`, story 09).
- Any web change: the web already treats a missing `tags` as no tags.
- Sharing tags (`specs/2026-12-tag-sharing`).
