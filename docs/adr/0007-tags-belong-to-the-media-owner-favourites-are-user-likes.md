# ADR-0007: Tags belong to the media owner, favourites are user likes

- Status: accepted
- Date: 2026-11-29
- Scope: catalog (tag model, favourites, search of medias by tag), ACL (who can tag and like)

## Context

The first tagging slice (`specs/2026-11-media-tagging`) let an owner tag their own medias, `favorite` included,
and list them by tag. Before building the Tags page, we had to decide what tags and favourites mean once
several users are involved: other users only see an owner's medias through **shared albums**.

Two usages were compared:

- **A. Personal views**: each user tags any media they can see, for themselves only.
- **B. Collaborative views**: tags describe the medias of their owner, and are shared so a family can tag and
  search together.

DPhoto is shared within a family: B is chosen for tags. A favourite, however, is personal by nature: it is
treated separately, as a "like".

## Decision

### Tags belong to the media owner

- A tag is a label carried by a media and owned by the **owner of the media**. Only the owner can see and
  change the tags of their medias; other users, including visitors of a shared album, see none of them.
- Tags always have a namespace (`people:luke`); bare tags are not allowed (`favorite` is reserved).
- Sharing tags with other users is a later feature (`specs/2026-12-tag-sharing`): each tag is shared
  explicitly, with two permissions — **visitor** (see the tag on the medias, search them, and access every
  media carrying it, even without access to its album) and **contributor** (also apply or remove it on medias
  the user can already access). A search by tag then spans every media the user can access, whoever owns it.

### Favourites are likes from users

- A favourite is a **like** from a **user** (not an owner) on a media. Any user who can view a media can like
  it, visitors without an owner included; several users can like the same media.
- Anyone who can view a media sees who liked it. Only a user can remove their own like: the owner of the media
  cannot remove the likes of others.
- When a user loses access to a media, their like is kept but hidden; it reappears if access is granted again.
- Favourites reuse the tag index underneath, in a distinct key space (`FAVORITE#{USER}` vs
  `TAG#{OWNER}#{TAG}`), because owner ids and user ids are both emails and would otherwise collide.

### Search of medias by tags

- Medias are searched with `GET /api/v1/medias?tags=…&owner=…`. In `tags`, `favorite` means "liked by the
  current user"; any other tag is a tag of the medias' owner. `owner` restricts the search to one owner's medias.
- The search expression is deliberately limited to **two levels**: a list of lists of tags, where the outer list
  is joined with **OR** and each inner list with **AND** (e.g. `[[favorite, people:charlie], [favorite,
  people:bob]]`). Arbitrary boolean expressions with parenthesis are not supported. Only a single tag is
  implemented for now.

## Considered options

- **Personal tags (A)**: each user tags any media they can access, in their own tag space. Rejected for tags:
  in a family, two parents tagging the same children would duplicate the work, and a grandparent without an
  owner could not benefit from it. Kept for favourites only.
- **Favourite as an owner tag**: the first implementation. Rejected: visitors could not like a media, and two
  users sharing an owner would share their favourites.
- **Tags of an owner visible on the medias of shared albums**: rejected, tags stay private until explicitly
  shared, tag by tag.
- **Tags owned by the user who applied them, stored on the media of another owner**: rejected with option A;
  it required qualifying every tag of a media with its author.

## Consequences

- The previous owner-level `favorite` tags are dropped: the feature was not in use, no migration is provided.
- `GET /api/v1/owners/{owner}/tags/{tag}/medias` is replaced by `GET /api/v1/medias?tags=…&owner=…`.
- Listing the medias of an album returns `tags` only to the media owner, and `favoritedBy` (user ids) to anyone
  who can view the media.
- Listing a user's favourites must filter out the medias they can no longer access: this filter is a security
  boundary.
- The CLI, which has no notion of user, can only download by owner tag, not by favourite.
