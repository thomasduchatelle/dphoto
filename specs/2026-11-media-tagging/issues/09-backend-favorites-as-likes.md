# 09 — Backend: favorites are likes from users

Status: ready

## Description

Replace the owner-level `favorite` tag by **likes**: any user who can view a media can like it, several users can
like the same media, and anyone who can view a media sees who liked it
([ADR-0007](../../../docs/adr/0007-tags-belong-to-the-media-owner-favourites-are-user-likes.md)).

Follow `specs/2026-11-media-tagging/design.md`: "Data model" and "Client/server interface (pinned contract)".

- **Domain** (`pkg/catalog`):
    - A tag must have a namespace: bare tags, `favorite` included, are rejected.
    - Like / unlike a media for a user (`usermodel.UserId`), idempotent.
    - A media carries the list of users who liked it, loaded with the medias of an album (no extra query).
- **Persistence** (`pkg/catalogadapters/catalogdynamo`):
    - `FavoritedBy` String Set on `#METADATA` (source of truth) and one `FAVORITE#{USER}` sibling per like, indexed
      in `MediaByTagIndex` under `FAVORITE#{USER}` / `MEDIA#{DATETIME}#{ID}`.
    - Re-key the tag index items to `MediaByTagPK = TAG#{OWNER}#{TAG}`, so tags and favorites cannot collide.
    - Same version-guarded writes as tags ([ADR-0006](../../../docs/adr/0006-media-tag-writes-version-guarded-not-transactional.md)),
      with one counter shared by tags and favorites (`TagVersion` renamed `IndexVersion`).
    - No migration: a value of `Tags` that is no longer a valid tag (the legacy `favorite`) is ignored on read with a
      WARN log; reading a media never fails because of it. The legacy index items are left behind.
- **API** (`api/lambdas`, one folder per operation):
    - `PUT` / `DELETE /api/v1/owners/{owner}/medias/{mediaId}/favorite`: like / unlike as the current user, `204`.
      Authorised to any user who can view the media (`IsAuthorisedToViewMedia` in the authorizer), with or without an
      owner. Declare the routes in the CDK (`deployments/cdk/lib/catalog/catalog-endpoints-construct.ts`).
    - `PUT` / `DELETE …/tags/{tag}` returns `400` for a tag without namespace.
    - `GET /api/v1/owners/{owner}/albums/{folderName}/medias` returns `favoritedBy` (user ids) on each media, to
      anyone who can list the album.
- Update `DATA_MODEL.md` (`#METADATA`, `TAG#`, `FAVORITE#`, `MediaByTagIndex`) and ADR-0006 if the counter rename
  makes it inaccurate.

The existing `GET /api/v1/owners/{owner}/tags/{tag}/medias` must keep working on the re-keyed index (it is replaced
in story 10).

Load the `go`, `expose-rest-api`, and `cdk` skills.

## Dependencies

None (07 is merged).

## Acceptance criteria

- A user who can view a media (owner, album visitor, media visitor) can like and unlike it; any other user gets `403`.
- Liking twice, or unliking a media not liked, is idempotent; concurrent likes of several users all persist.
- Listing the medias of an album returns `favoritedBy` for each media without any per-media query.
- `favorite` and any tag without namespace are rejected by the domain and by the tag endpoints (`400`).
- A media holding a legacy `favorite` in its `Tags` still loads, without that value.
- Tag index items are keyed `TAG#{OWNER}#{TAG}`, favorite index items `FAVORITE#{USER}`; `DATA_MODEL.md` reflects it.
- Tests follow the Go table-driven style (domain, repository against the local DynamoDB, authorizer routes).

## Out of scope

- Listing a user's favorites across owners (story 10).
- Any web change (story 11).
- Removing the likes of other users: nobody can, the owner of the media included.
