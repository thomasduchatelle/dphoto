# ADR-0009: The distinct tags of an owner are listed from a counted registry

- Status: accepted
- Date: 2026-11-30
- Scope: `pkg/catalogadapters/catalogdynamo` (tag persistence) + `DATA_MODEL.md`

## Context

The Tags page lets an owner switch between their tags: it needs the **set of distinct tags** an owner has used.
The `MediaByTagIndex` answers "the medias of a tag" (`TAG#{OWNER}#{TAG}`), not "the tags of an owner": DynamoDB has
no `DISTINCT`, and the source of truth of the tags is a String Set on each media's `#METADATA`
([ADR-0006](0006-media-tag-writes-version-guarded-not-transactional.md)). Listing the tags must not scan the table.

Tag writes are lock-free and concurrent (paint-tagging, retries): whatever maintains the list must stay right when
the same tag is added and removed on different medias at the same time — in particular when the **last** media
carrying a tag is untagged while another media is being tagged.

## Decision

One **registry item per tag of an owner**, `PK = {OWNER}#TAGS`, `SK = TAG#{TAG}`, holding `MediaCount`: the number
of medias carrying the tag. Listing the tags is a single `Query` on `{OWNER}#TAGS`, keeping `MediaCount > 0`,
ordered by tag (so grouped by namespace).

- `AddTag`/`RemoveTag` already update the `#METADATA` Tags set with one atomic `UpdateItem`. It now returns the
  **previous** item (`ALL_OLD`): the add (or remove) knows whether it actually changed the set. Only a change moves
  the count, `+1` or `-1`; an idempotent repeat does not. Because the `#METADATA` update is serialised by
  DynamoDB, each change is counted exactly once, whatever the concurrency.
- The count is moved with an atomic `ADD MediaCount :delta`: concurrent moves commute, so the final count is right
  whatever order they land in. A count can be transiently `0` or negative (a remove landing before the add of the
  same media): the read ignores it.
- The operation that brings the count to **exactly zero** deletes the item, conditionally on `MediaCount = 0`. If a
  concurrent add counted a media in between, the condition fails and the tag stays; if the add lands after the
  delete, `ADD` recreates the item with a count of 1.
- The count is moved right after the `#METADATA` update, before the `TAG#` sibling.

## Considered options

1. **Scan the `TAG#` siblings, or query a new GSI keyed by owner.** Rejected: reads every (media, tag) pair to
   deduplicate them, so the cost and latency grow with the number of tagged medias; a new GSI also doubles the cost
   of every tag write.
2. **Registry as a String Set of tags, added on every `AddTag`.** Cheap and self-healing on retry, but nothing can
   tell when the last media loses a tag: removing it requires querying the GSI first, which is eventually
   consistent and races with a concurrent add on another media (the tag would disappear while still used).
   Never removing them leaves stale tags in the switcher.
3. **Registry item per tag listing the media ids carrying it.** Idempotent on retry, but add and remove of the same
   media landing out of order need a version per member (tombstones in a map), and a 400 KB item caps a tag to
   ~10k medias.
4. **Counted registry item per tag (chosen).** One cheap query to read, one extra write per actual change, exact
   under concurrency thanks to the serialised `#METADATA` update and the commutative counter.
5. **Transaction grouping the `#METADATA` update and the count.** Exact even on a crash, but it was rejected for
   tag writes by ADR-0006 (cost, retry path, no returned values to version the sibling).

## Consequences

- **Accepted residual: a failure between the `#METADATA` update and the count is not healed by a retry.** The
  retried add (or remove) no longer changes the set, so it does not move the count. The count then stays off by one:
  a stale tag shown with no media, or a tag missing from the list until it is added to another media (or removed
  from all of them). The window is the same as ADR-0006's, and the AWS SDK retries throttled calls; a recount from
  the `MediaByTagIndex` can be written if a drift is ever observed.
- No backfill: tags written before the registry are not counted. Only `favorite` was used, and it is no longer a
  tag (ADR-0007).
- A media deleted without removing its tags would leave its tags counted: there is no media deletion today, it will
  have to decrement the registry if one is added.
- The count of medias per tag is available for free, should the switcher want to display it.
