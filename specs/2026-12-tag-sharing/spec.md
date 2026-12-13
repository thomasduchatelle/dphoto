# Tag Sharing

_Captured idea — to be refined (design and issues) before implementation._

## Intent

Let a family tag and browse their medias together: an owner shares some of their tags with other users, who can then
see them, search the medias carrying them — even without access to the albums of these medias — and, if allowed,
apply them on the owner's medias.

Builds on `specs/2026-11-media-tagging` and
[ADR-0007](../../docs/adr/0007-tags-belong-to-the-media-owner-favourites-are-user-likes.md): a tag belongs to the
owner of the media carrying it, and is private until shared.

## Vocabulary

- **Shared tag**: a tag of an owner that has been shared with a user, with one of the permissions below.
- **Tag visitor**: can see the tag on the medias carrying it, search these medias, and view them (thumbnails and
  originals), whether or not their albums are shared with them.
- **Tag contributor**: a tag visitor who can also apply and remove the tag on the owner's medias they can already
  view (for example through a shared album).

## User journeys

1. **Share a tag**: the owner shares a tag (e.g. `people:charlie`) with a user, as visitor or contributor, and can
   revoke it. Each tag is shared explicitly (no namespace wildcard).
2. **Search across owners**: searching `people:charlie` returns every media the user can access carrying a tag of
   that name — their own and those of the owners who shared it — without having to choose an owner. `owner=…`
   restricts the search to one owner.
3. **View a media through a tag**: a media carrying a shared tag can be opened, and its thumbnail displayed, without
   access to its album.
4. **Contribute**: a tag contributor applies the shared tag on the owner's medias they can view.
5. **List tags**: a user can list the tags available to them (their own and the ones shared with them).
6. **Search by several tags**: a list of lists of tags, the outer list joined with OR, the inner lists with AND
   (e.g. `(favorite AND people:charlie) OR (favorite AND people:bob)`).

## Requirements to resolve in the design

- Authorising the access to a media (`/owners/{owner}/medias/{mediaId}/{filename}`, thumbnails included) because it
  carries a tag shared with the user.
- A photo viewer that does not depend on the album of the media.
- The encoding of the list-of-lists search in `GET /api/v1/medias?tags=…`.
- Renaming a tag (`dphoto tag rename`) must carry its shares to the new tag, and deleting it (`dphoto tag delete`)
  must revoke them.

## Out of scope

- Sharing a whole namespace (`people:*`).
- Sharing favorites: favorites are likes from users, already visible to anyone who can view the media.
