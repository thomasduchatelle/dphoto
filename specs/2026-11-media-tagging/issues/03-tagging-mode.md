# 03 — Tagging mode on the album page (desktop)

Status: done

## Description

Let the owner of an album tag its photos quickly, with the interaction chosen by the spike: pick a tag once, then
click the photos to toggle it ("paint" model). Follow `specs/2026-11-media-tagging/design.md`, "Chosen interaction"
(points 1 to 4, 6 and 7): it is the specification of this story; the prototype it was derived from is
`web-nextjs/prototypes/tagging/AlbumPageTaggingMode.stories.tsx` on the branch
`spike/2026-11-media-tagging-interaction` (throwaway code: read it for the look, do not merge it).

Only the owner of the album sees tags and tagging mode
([ADR-0007](../../../docs/adr/0007-tags-belong-to-the-media-owner-favourites-are-user-likes.md)); tags always have a
namespace, `favorite` is not a tag and never appears in the tag lists (the like star is unaffected).

- **Mode**: a `Tag` button in the album header (and the mobile actions FAB) with a tooltip giving the `t` shortcut;
  the plain `t` key toggles the mode (ignored while typing in a field); `Esc` or the banner's button exits.
- **Banner** (md+): sticky above the grid; active tag, suggested tags (click = becomes the active tag), `+ More…`
  opening the tag picker. While a tag is active, clicking a photo toggles the tag on it instead of opening the
  viewer, and the photos carrying the active tag are outlined.
- **Tag picker**: modal with a free-solo MUI `Autocomplete` over the owner's tags; `Enter` uses the tag as typed,
  `Tab`/arrows pick an existing one; normalised input; a tag without `namespace:value` is refused inline. Build it
  as a reusable component: story 03.2 opens it from the mobile popover.
- **Tags on thumbnails** (desktop, owner only): small chips in the hover overlay of the thumbnail, under the source,
  time and download button; in tagging mode, the overlay is always shown and the chips are removable (✕).
- **Suggested tags**: recently used tags of the page session first, then the owner's tags from
  `GET /api/v1/tags` (the current user's owner, who is the album owner since tagging mode is owner-only), ~7 at most.
- **State**: tagging mode, active tag and recently used tags in the catalog state; toggling reuses the existing
  `domains/catalog/media-tag` thunks/actions (optimistic, reverted on failure), adapted to find the media by its
  owner and id like the like actions; the owner's tags loaded through a new port on `FetchCatalogAdapter`, with a
  wiremock stub (`test/wiremock`).

Load the `nextjs` and `ui-components` skills.

## Dependencies

None (01, 05, 09 and 11 are done).

## Acceptance criteria

- The owner enters / exits tagging mode with the `Tag` button, `t`, `Esc`, or the banner's button; visitors see
  neither the button nor the shortcut.
- The banner shows the active tag, the suggested tags (recent first, then the owner's tags, no `favorite`), and
  `+ More…`.
- The picker creates a new normalised `namespace:value` tag or picks an existing one; tags without namespace are
  refused.
- With an active tag, clicking a photo toggles the tag (optimistic, reverted on failure) and the photos carrying it
  are outlined; without tagging mode, clicking a photo still opens the viewer.
- The owner sees the tags on the thumbnails on desktop, removable in tagging mode.
- Covered by vitest (actions + selectors together, thunks with fakes) and Storybook stories (mode off with tags,
  mode on without active tag, mode on with an active tag, picker with a validation error, visitor).

## Out of scope

- The mobile per-photo tag icon and popover (story 03.2): on mobile, this story only needs the mode toggle not to
  break the page.
- The like star (story 11), the Tags page and its switcher (story 04).
- Server-side multi-select.
