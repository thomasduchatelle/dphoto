# Media Tagging — Design

Technical direction spanning several issues. The "how". See [spec.md](./spec.md) for the "what", and
[ADR-0007](../../docs/adr/0007-tags-belong-to-the-media-owner-favourites-are-user-likes.md) for why tags belong to
the media owner and favorites are user likes.

## Context boundary

Tags and favorites are **catalog** concerns: both are attributes of a media, stored on the media's partition.
Who may *read* a favorite across owners is an **ACL** concern: it is evaluated in `pkg/acl/catalogacl`, next to
`IsAuthorisedToViewMedia`, with the same rules.

| Layer   | Component                                       | Responsibility                                                                                       |
|---------|-------------------------------------------------|------------------------------------------------------------------------------------------------------|
| Domain  | `pkg/catalog`                                   | Tag value object (parse/normalise), add/remove tag, like/unlike, list medias by tag or by favorite. |
| ACL     | `pkg/acl/catalogacl`                            | Search medias by tag or favorite, filtering the favorites down to the medias the user can still view. |
| Adapter | `pkg/catalogadapters/catalogdynamo`             | Persist tags and favorites on the media partition; query them through `MediaByTagIndex`.            |
| API     | `api/lambdas`                                   | Tag, like, and search endpoints; `tags` / `favoritedBy` on album medias.                             |
| Web     | `web-nextjs/domains/catalog` + album/tags pages | Like star, tagging mode, Tags page + header nav.                                                     |

## Data model

A tag is identified by its **normalised string**: lowercased, spaces removed, URL-safe (`[a-z0-9:._-]`);
`namespace:value` split on the **first** colon. A tag **must** have a namespace: bare tags are rejected, and
`favorite` is reserved.

Tags and favorites follow the same pattern: a **String Set on `#METADATA`** is the source of truth (loaded with the
album, no extra query), and **one sibling item per value** feeds the shared `MediaByTagIndex` GSI. Writes are
version-guarded as described in [ADR-0006](../../docs/adr/0006-media-tag-writes-version-guarded-not-transactional.md);
the version counter (`TagVersion`, renamed `IndexVersion`) is shared by tags and favorites of a media.

| PK                   | SK                | Content                                                                                                  |
|----------------------|-------------------|----------------------------------------------------------------------------------------------------------|
| `{OWNER}#MEDIA#{id}` | `#METADATA`       | `Tags` (String Set, owner's tags), `FavoritedBy` (String Set of `UserId`), `IndexVersion`                 |
| `{OWNER}#MEDIA#{id}` | `TAG#{TAG}`       | Index item: `MediaByTagPK = TAG#{OWNER}#{TAG}`, `MediaByTagSK = MEDIA#{DATETIME}#{ID}`, `IndexVersion`   |
| `{OWNER}#MEDIA#{id}` | `FAVORITE#{USER}` | Index item: `MediaByTagPK = FAVORITE#{USER}`, `MediaByTagSK = MEDIA#{DATETIME}#{ID}`, `IndexVersion`     |

- The `TAG#` and `FAVORITE#` prefixes on `MediaByTagPK` keep the two key spaces apart: owner ids and user ids are
  both emails.
- The GSI projects `KEYS_ONLY`: the media owner and id are read from the table `PK` (`{OWNER}#MEDIA#{id}`), so the
  index SK does not need the owner. The GSI definition itself does not change (only the key values).
- **No migration**: index items written with the previous `{OWNER}#{TAG}` key are never queried again, and a
  legacy `favorite` value in `Tags` (or any value that is no longer a valid tag) is ignored on read with a WARN log.
  Reading a media must never fail because of them.

### Reading favorites (security boundary)

`favorite` for user `U`:

1. Query `MediaByTagIndex` on `FAVORITE#{U}`, newest first.
2. Batch-read the candidates' `#METADATA`: drop the ones whose `FavoritedBy` no longer contains `U` (orphan
   index item, see ADR-0006), and read their current album.
3. Keep only the medias `U` can view — same rules as `IsAuthorisedToViewMedia`: the media belongs to `U`'s owner,
   or `U` holds an `album:visitor` scope on its album, or a `media:visitor` scope on the media. The scopes are
   loaded once (`ListScopesByUser`), not per media.
4. Sort by media date DESC (then id DESC): the batch-read loses the index order.

A like on a media `U` can no longer view stays in storage, hidden, and reappears if access is granted again.

### Distinct tags

The `TAG#{OWNER}#{TAG}` index finds medias *of* a tag, not the *set* of tags an owner has used. The Tags page
switcher reads that set from a **counted tag registry**, see
[ADR-0009](../../docs/adr/0009-distinct-tags-listed-from-a-counted-registry.md):

| PK             | SK          | Content                                                           |
|----------------|-------------|-------------------------------------------------------------------|
| `{OWNER}#TAGS` | `TAG#{TAG}` | `Tag`, `MediaCount`: the number of the owner's medias carrying it |

- `AddTag`/`RemoveTag` read the previous `#METADATA` (`ReturnValues: ALL_OLD`) of their set update: only an add
  that changed the set counts `+1`, only a remove that changed it counts `-1` (atomic `ADD`, so concurrent changes
  commute). The count is moved before the `TAG#` sibling is written or deleted.
- The change that brings the count to exactly `0` deletes the item, conditionally on `MediaCount = 0`: a concurrent
  add on another media keeps it, or recreates it.
- Listing is one `Query` on `{OWNER}#TAGS`, keeping `MediaCount > 0` (a count is transiently `0` or negative when a
  remove lands before the add of the same media), ordered by tag, so grouped by namespace.

### GSI duplication

Any GSI schema change touches two places until `2026-09-retire-appdynamodb-schema` lands: the CDK construct
`deployments/cdk/lib/catalog/catalog-store-construct.ts` and the legacy Go helper
`pkg/awssupport/appdynamodb/create_update_table.go`.

## Client/server interface (pinned contract)

Under `/api/v1`, authorisation handled by the authorizer. `{tag}` is the normalised tag string, URL-path-encoded.

### Media DTO

```json
{
  "id": "...",
  "type": "IMAGE",
  "filename": "...",
  "time": "2024-01-02T10:00:00Z",
  "source": "...",
  "tags": [
    "people:luke"
  ],
  "favorited": true,
  "favoritedBy": [
    "alice@example.com",
    "bob@example.com"
  ]
}
```

- `tags` is only present when the current user is the owner of the media (omitted otherwise).
- `favorited` is `true` when the current user liked the media; `favoritedBy` lists the `UserId` (email) of the
  **other** users who liked it. Both are returned to anyone who can view the media.

### Medias of an album

`GET /api/v1/owners/{owner}/albums/{folderName}/medias` → `200`, array of Media DTO (unchanged route).

### Add / remove a tag

`PUT` / `DELETE /api/v1/owners/{owner}/medias/{mediaId}/tags/{tag}` — owner only, idempotent, `204`. `400` if the
tag has no namespace (`favorite` included).

### Like / unlike a media

`PUT` / `DELETE /api/v1/owners/{owner}/medias/{mediaId}/favorite` — adds or removes the like of the **current user**.
Idempotent, `204`. Allowed to any user who can view the media (`IsAuthorisedToViewMedia`), with or without an owner.

### Search medias by tag

`GET /api/v1/medias?tags={tag}[&owner={owner}]` → `200`, array of Media DTO extended with its album, newest first:

```json
[
  {
    "id": "...",
    "type": "IMAGE",
    "filename": "...",
    "time": "2024-01-02T10:00:00Z",
    "source": "...",
    "albumId": {
      "owner": "...",
      "folderName": "/2024-01_Holiday"
    },
    "favorited": true,
    "favoritedBy": [
      "alice@example.com"
    ]
  }
]
```

- `tags=favorite`: medias liked by the current user, across every owner, filtered as described in
  "Reading favorites".
- `tags=<namespace:value>`: medias of the current user's owner carrying the tag. Another `owner`, or a user without
  owner, gets `[]` until tags can be shared (`specs/2026-12-tag-sharing`).
- `owner` restricts the result to the medias of this owner.
- Only a single tag is supported: `400` otherwise (a comma, or a repeated `tags` parameter that API Gateway joins
  with commas, is several tags). The search concept (ADR-0007) is a list of lists of tags — OR of ANDs — and will be
  encoded in this same `tags` parameter when needed.
- The authorizer lets any authenticated user through: `catalogacl.SearchMediasCase` only returns the medias the user
  can view.
- Replaces `GET /api/v1/owners/{owner}/tags/{tag}/medias`, which is removed.

### Users details

`GET /api/v1/users?emails=…` (existing) resolves names and pictures of the users who liked a media.

### List the owner's distinct tags (story 05)

`GET /api/v1/owners/{owner}/tags` — owner only (`CanManageTags`, like tagging) → `200`, the tags ordered by name
(grouped by namespace), `[]` when the owner has none:

```json
{
  "tags": [
    {
      "name": "people:luke"
    }
  ]
}
```

The structure of the tags as an object is to future-proof the model.

## Web

- `Media` (`web-nextjs/domains/catalog/language`) carries its `albumId`, its `tags`, `favorited` (liked by the
  current user), and `favoritedBy` as `UserDetails[]` (the other users): the adapter resolves the likers' details
  with `GET /users?emails=` (like `fetchAlbums` does for `sharedWith`), falling back to the email when unknown.
- The like actions and thunks are shared by every page holding medias (album page, Tags page): the actions work on
  any state with `medias: MediaWithinADay[]`, the thunk implementation is shared, each page has its own thunk
  declaration.
- The media grid is a shared component (`web-nextjs/components/MediaGrid/`) linking each media to its own album.

## Interaction model (cross-cutting UI decision)

Two distinct gestures, so the common case stays one click and the general case stays fast:

- **Favorite (like)**: a star on each media in the album grid and in the viewer, for every user who can view it;
  one click toggles the current user's like. Filled when the current user liked it; as soon as another user liked
  it, a badge shows the total count of likes (the current user included), and their names and avatars on hover
  (desktop only). Independent of tagging mode.
- **Tagging mode** (owner only): entered via `t` or a button, a type-ahead picker selects one active tag
  (autocomplete existing, create-on-the-fly, recently-used client-side quick-picks). While active, a header banner
  shows the tag and clicking a media toggles that tag on it ("paint" model). `ESC` or a button exits.

This "pick the tag once, then paint" model is the chosen alternative to server-side multi-select; multi-select is
explicitly not implemented.

## Slicing

1. Interaction spike — pick the tagging interaction (decision recorded below once made).
2. Favorites, end-to-end:
    - `02.1`, `02.2`, `07`: first implementation (owner-level `favorite` tag), done and superseded.
    - `08` tags private to the owner, `09` backend likes, `10` backend search endpoint, `11` web like star,
      `02.3` Tags page. Web stories code against this contract with wiremock stubs, in parallel with the backend.
3. Chosen tagging mode wired into the album page.
4. Tag switcher on the Tags page.
5. List the owner's distinct tags (feeds the switcher).
6. CLI download by tag.

## Chosen interaction

_To be filled by the interaction spike (issue 01). Until then, the paint model in the section above is the working
assumption, not a decision._
