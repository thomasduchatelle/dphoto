# 11 — Web: the star likes a media

Status: done

## Description

The star on the album grid and in the media viewer toggles the **like of the current user**, instead of the owner's
`favorite` tag ([ADR-0007](../../../docs/adr/0007-tags-belong-to-the-media-owner-favourites-are-user-likes.md)).
Every user who can view a media gets the star, visitors included.

- **Star**: filled when the current user liked the media; one click toggles their like, optimistically, reverted on
  failure. As soon as another user liked it, a badge shows the total count of likes, the current user included
  (no badge when nobody or only the current user liked it). Hovering the star (desktop) shows the names and avatars
  of the other users who liked it; mobile only shows the badge.
- **Model** (`web-nextjs/domains/catalog/language`):
    - `Media` carries its `albumId`, `favorited` (liked by the current user), and `favoritedBy: UserDetails[]` (the
      other users), as returned by the API.
- **State**: `mediaFavorited` / `mediaUnfavorited` actions that work on any state holding
  `medias: MediaWithinADay[]` (a small generic action creator is fine: `createAction` is bound to one state type),
  so the Tags page (story 02.3) reuses them. The like thunks find the owner from the media's `albumId`, and are
  exposed through a declaration for the album page; the Tags page will add its own declaration on the same thunks.
- **Adapter** (`domains/catalog/adapters/api/FetchCatalogAdapter.ts`): reads `favorited` and `favoritedBy` from the album medias
  and resolves the users' details in one `GET /api/v1/users?emails=` call per album (like `fetchAlbums` does for
  `sharedWith`), falling back to the email when a user is unknown; calls
  `PUT` / `DELETE /api/v1/owners/{owner}/medias/{mediaId}/favorite`.
- The star no longer uses the tag thunks (`domains/catalog/media-tag`): keep that module, the tagging mode
  (story 03) relies on it.
- **Wiremock** (`test/wiremock`): stubs for the like endpoints, and `favoritedBy` on some medias of
  `medias.subnautica.get.json` (liked by the local dev user and/or other known users) so the feature can be tried
  locally.

Follow the contract in `specs/2026-11-media-tagging/design.md` ("Client/server interface" and "Web"): the backend
(story 09) is built in parallel.

Relevant: `app/(authenticated)/albums/[ownerId]/[albumId]/_components/AlbumMediaGrid/` (`MediaThumbnail.tsx`),
`AlbumPageContent/`, `PhotoViewerClient/`, `components/FullScreenMediaViewer/`.

Load the `nextjs` and `ui-components` skills.

## Dependencies

None (contract pinned, wiremock stubs).

## Acceptance criteria

- Owners and visitors see the star on every media of the album grid and in the viewer.
- The star is filled only when the current user liked the media; clicking it likes / unlikes it optimistically, and
  a failure reverts the state.
- The badge shows the total count of likes once another user liked the media; on desktop, hovering shows the names
  and avatars of the other users.
- The `Media` model carries `albumId`, `favorited`, and `favoritedBy`, populated from the album medias load.
- Covered by vitest (actions + selectors together, thunks with fakes) and Storybook stories (not liked, liked by me,
  liked by others, liked by me and others, visitor).

## Out of scope

- The Tags page (story 02.3).
- Tagging mode and tag display (story 03).
- Removing the likes of other users: nobody can.
