# ADR-0010: The full-screen viewer is an overlay of the list page, opened by a search parameter

- Status: accepted
- Date: 2026-12-09
- Scope: `web-nextjs` (NextJS App Router)
- Supersedes: the modal interception of ADR-0001, and "the route is the source of truth" of ADR-0003

## Context

ADR-0001 opened a media full-screen through a parallel + intercepting route (`@modal/(.)photos/[photoId]`), with a
fallback page (`photos/[photoId]`). Both rendered `PhotoViewerClient`, which loaded the album again on the server
and kept it in its own reducer. Once favourites and tags could be changed from the viewer, this design showed
its limits:

- **Two copies of the same medias.** The viewer and the album grid each had their own state. A favourite or a tag
  set in the viewer was lost when going back to the grid.
- **Slow to open.** Every opening re-loaded all the albums and the medias of the album on the server, although
  the grid already had them.
- **Only from the album page.** The interception lived under the album segment. From the Tags page, a thumbnail
  was a full navigation to the photo page (slow), whose "close" led to the album, and previous/next walked
  through the album instead of the tag.

## Decision

- **The page listing the medias renders the viewer itself, over its grid, from its own state.** The album page
  and the Tags page render `FullScreenMediaViewer` with the medias they already hold (`useMediaViewer`, in
  `app/(authenticated)/_components/`, selects them from the opened media). There is one state per page:
  what is changed in the viewer is on the grid when it closes, and previous/next follow the list the media was
  opened from.
- **The opened media is a search parameter of the page:** `?media=<MediaId>`, with `&play` for the slideshow
  (`/albums/<owner>/<folder>?media=…`, `/tags?tag=people:luke&media=…`). The page reads it with
  `useSearchParams()`. The URL is refresh-safe, and shareable from the album page.
- **The browser history is driven directly** (`app/(authenticated)/_components/useMediaViewer/media-viewer-history.ts`),
  relying on the integration of `window.history` in the App Router (since Next 14.1):
  - opening pushes a history entry: no server request, no remount; the back button closes the viewer; a second
    opening while the viewer opened by the page is shown (double click) is ignored;
  - moving to another media replaces the entry while keeping Next's internal history state, so the router does
    not re-render the page at each slide;
  - closing goes back when the viewer was opened from the page, or removes the parameter when the page was
    loaded with it (a shared link), so "close" never leaves the site.
- **`/albums/<owner>/<folder>/photos/<MediaId>` stays the canonical link of a media** (thumbnail `href`, open in a
  new tab, links already shared). It redirects to the album page with the media opened.

## Considered options

- **`router.push('?media=…')` / `router.replace`**: the obvious way to change a search parameter in the App Router.
  Rejected: each opening and each slide is a navigation, which requests the page from the server again and
  re-renders it, which is the slowness this decision removes.
- **Keep the routes, share a store above them**: an intercepting route at the `(authenticated)` level reading the
  medias from a store held by the layout. It solves the same problems but needs a third place holding page state,
  and the pages' reducers would have to move into it to avoid drift.
- **A layout per album sharing the state with the modal**: solves the lost favourites on the album page only,
  not the Tags page.

## Consequences

- The viewer only shows what the page has loaded. A media missing from the list (stale link) opens nothing; the other medias of the page can still be opened. If the
  lists become paginated, the viewer will need a thunk to load the next page.
- The same media has a URL per page it is opened from. Links to share must use the canonical
  `/albums/…/photos/…` URL: a `/tags?…` URL refers to the tags of the reader, not the owner's.
- A `MediaId` is derived from the content: in a list mixing owners (favourites), the same photo backed up by two
  owners has the same id, and the first one is opened.
- Moving between medias relies on Next ignoring `history.replaceState` calls carrying its own state. If that
  changes, the page re-renders at each slide (slower), but the viewer keeps its position: it owns its index once
  opened.
- While sliding, only the address bar follows: `useSearchParams()` keeps the media the viewer was **opened** with.
  It must never be read as the media currently shown; the viewer is the only one to know it.
- The page and the viewer share the tagging state: the viewer closes the tags of a media it opened when it goes
  away (back button), so they do not reappear on the grid.
