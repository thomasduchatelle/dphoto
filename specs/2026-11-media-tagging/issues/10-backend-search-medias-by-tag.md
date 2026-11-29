# 10 — Backend: search medias by tag, favorites across owners

Status: ready

## Description

Replace `GET /api/v1/owners/{owner}/tags/{tag}/medias` by `GET /api/v1/medias?tags={tag}[&owner={owner}]`, which
also lists the favorites of the current user across every owner whose medias they can view.

Follow `specs/2026-11-media-tagging/design.md`: "Reading favorites (security boundary)" and "Search medias by tag".

- `tags=favorite`: medias liked by the current user (any user, with or without an owner), newest first, **filtered
  down to the medias the user can still view** — same rules as `IsAuthorisedToViewMedia`, evaluated in
  `pkg/acl/catalogacl` with the user's scopes loaded once (`ListScopesByUser`), not per media. Likes on medias the
  user can no longer view are hidden, not deleted.
- `tags=<namespace:value>`: medias of the current user's owner carrying the tag, newest first. A user without owner,
  or an `owner` other than theirs, gets `[]` (tags cannot be shared yet).
- `owner` restricts the result to the medias of this owner.
- A single tag only: anything else (several tags, empty) is a `400`. The list-of-lists search concept of ADR-0007
  will extend this same parameter later.
- Response: the Media DTO extended with `albumId` (`owner`, `folderName`); `tags` only on the medias owned by the
  current user; `favorited` and `favoritedBy` (the other users) on every media, like the album medias.
- Remove the `list-medias-by-tag` lambda, its authorizer route (and test), and its CDK route; declare the new route
  in the authorizer (authenticated user, the filtering is done by the use case) and in the CDK.

Load the `go`, `expose-rest-api`, and `cdk` skills.

## Dependencies

09.

## Acceptance criteria

- `GET /api/v1/medias?tags=favorite` returns the medias liked by the current user, across owners, newest first.
- A liked media is excluded when the user is neither its owner, nor a visitor of its album, nor a visitor of the
  media; it is returned again once access is granted again.
- `GET /api/v1/medias?tags=people:luke` returns the owner's medias carrying the tag; `[]` for a user without owner or
  for another `owner`.
- `owner` restricts the result; several tags or an empty `tags` returns `400`.
- `GET /api/v1/owners/{owner}/tags/{tag}/medias` no longer exists (lambda, authorizer, CDK).
- `DATA_MODEL.md` and `design.md` stay accurate.
- Tests follow the Go table-driven style, the access filter in particular (owner, album visitor, media visitor,
  revoked access, media moved to an album that is not shared).

## Out of scope

- Several tags (`OR` / `AND`) and tags shared by other owners (`specs/2026-12-tag-sharing`).
- Pagination.
- Any web change (story 02.3).
