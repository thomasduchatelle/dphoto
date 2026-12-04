# 04 — Tag switcher on the Tags page

Status: done

## Description

Let the user view the medias of any of their owner's tags on the Tags page, not just their favorites.

Add a switcher that offers the favorites (surfaced distinctly) and the owner's tags grouped by namespace (from the
list-owner-tags endpoint, story 05) and, on selection, shows the grid of all medias carrying that tag through
`GET /api/v1/medias?tags={tag}`. The selected tag is reflected in the URL so a tag view is shareable/bookmarkable
(the normalised tag is URL-safe). A user without owner (visitor only) is only offered the favorites.

Load the `nextjs` and `ui-components` skills.

## Dependencies

02.3, 05, 10.

## Acceptance criteria

- The Tags page offers a switcher with the favorites and the owner's tags grouped by namespace.
- Selecting a tag shows all its medias across albums; the tag appears in the URL.
- Landing on the page still defaults to the favorites.
- Covered by Storybook/visual and unit tests.

## Prototype

The page title used as a drop-down was not user-friendly. Six variants were compared on `/tags` (chip bar, sidebar
list, namespace tabs, search field, title drop-down, sidebar with chips) on the branch
`prototype/2026-11-media-tagging-tag-switcher`. Verdict: a sidebar where the tags are chips grouped by collapsible
namespaces, with the favorites on top; it becomes a drawer on small screens. The count of tags per namespace was
dropped: it adds no value.

## Out of scope

- Tag counts.
- Filtering by several tags at once; crossing with location.
- Tags shared by other owners (`specs/2026-12-tag-sharing`).
- Editing tags from this page.
