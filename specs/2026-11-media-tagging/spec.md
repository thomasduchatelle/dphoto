# Media Tagging

## Intent

Let an owner attach **tags** to their medias so they can find and act on medias across albums — growing into a full tag-based browsing experience, and ultimately downloading the originals of every media carrying a given tag.

Let **any user** mark the medias they love as **favorites**, whoever owns them, and see who else liked them.

Tagging and liking must be **extremely quick** from the album page, where users already spend time looking at the media grid.

## Vocabulary

- **Tag**: a normalised, lowercase, URL-safe `namespace:value` label carried by a media (e.g. `people:luke`, `place:school`, `activity:ski`). It belongs to the **owner of the media**.
- **Namespace**: the part of a tag before the first colon (`people`, `place`, `activity`). Every tag has a namespace. Namespaces are free-form — the owner invents them on the fly.
- **Value**: the part after the first colon (`luke`, `school`, `ski`).
- **Favorite**: a like given by a **user** to a media they can view. Several users can like the same media. `favorite` is a reserved word: it cannot be used as a tag, but it is used to search the current user's favorites alongside tags.
- **Tagging mode**: a UI state where a single tag is "active" and clicking a media toggles that tag on it ("paint" model).

## Who can do what

- Only the **owner** of a media can see, add, or remove its tags. Visitors of a shared album see no tags.
- **Any user who can view a media** (owner or visitor, with or without an owner) can like it, and see who liked it.
- A user can only remove their own like. The owner cannot remove the likes of others.
- When a user loses access to a media, their like is hidden (not deleted); it reappears if access is granted again.

Sharing tags with other users is a separate feature: `specs/2026-12-tag-sharing`.

See [ADR-0007](../../docs/adr/0007-tags-belong-to-the-media-owner-favourites-are-user-likes.md).

## User journeys

### 1. Like a media (fastest path)
On the album page and in the media viewer, each media shows a star. One click toggles the current user's like. A media liked by the user shows a filled star; the number of likes from other users is displayed next to it, and hovering it (desktop) shows their names and avatars.

### 2. Tag medias in "tagging mode"
On the album page, the owner presses `t` (or clicks a dedicated button) and picks a tag via a type-ahead picker that autocompletes existing tags (grouped by namespace), offers recently-used tags as quick-picks, and lets them create a new `namespace:value` tag on the fly. Once a tag is picked, the page enters **tagging mode**: a header banner shows the active tag, and clicking any media toggles that tag on it. `ESC` or a button exits the mode.

Recently-used tags are a client-side convenience (last 5–10, reset on page refresh).

### 3. Browse favorites and tags
A top-level header navigation (`Albums | Tags`, with `Map | Settings` as future siblings) gives access to a **Tags page**, for every user. It opens on the user's **favorites**, across every owner whose medias they can view. A switcher offers the owner's tags (grouped by namespace). It displays the grid of all medias carrying the selected tag, across all albums.

### 4. Download originals of a tag
From the CLI: `dphoto download --tag <tag> --to <dir>` downloads the originals (from S3) of every media carrying the owner's tag, across all albums. Favorites are not available from the CLI (it has no notion of user). This is the end goal the data model must support; it is specified here only to anchor the design, and will be delivered in a later feature.

## Scope of this feature

1. **Interaction spike** — explore radically different tagging interactions and pick one (decision only, no production code).
2. **Favorites as likes, end-to-end** — the backend (data model, like endpoints, search endpoint), the star on the album grid and in the viewer, and the Tags page + header navigation showing the user's favorites.
3. **Tagging mode** — the chosen interaction wired in for namespaced tags.
4. **Tag switcher** on the Tags page.
5. **List the owner's distinct tags** — the enumeration the switcher relies on.
6. **CLI download by tag** — the north-star goal.

The feature must not be advertised to users before favorites and tags behave as described above: the previous owner-level `favorite` tag is dropped without migration.

## Out of scope

- Tag counts on the Tags page.
- Sharing tags, and seeing tags of other owners (`specs/2026-12-tag-sharing`).
- Filtering by several tags at once, and crossing tags with location — a separate future feature.
