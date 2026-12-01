# ADR-0009: The distinct tags of an owner are listed from an owner-keyed index

- Status: accepted
- Date: 2026-12-01
- Scope: `pkg/catalogadapters/catalogdynamo` (tag persistence) + `DATA_MODEL.md` + `CatalogStoreConstruct`

## Context

The Tags page lets an owner switch between their tags: it needs the **set of distinct tags** an owner has used.
The `MediaByTagIndex` answers "the medias of a tag" (`TAG#{OWNER}#{TAG}`), not "the tags of an owner": DynamoDB has
no `DISTINCT`, and the source of truth of the tags is a String Set on each media's `#METADATA`
([ADR-0006](0006-media-tag-writes-version-guarded-not-transactional.md)). Listing the tags must not scan the table.

Tag writes are lock-free and concurrent (paint-tagging, retries): whatever lists the tags must stay right when the
same tag is added and removed on different medias at the same time, in particular when the **last** media carrying a
tag is untagged while another media is being tagged.

## Decision

The `TAG#{TAG}` sibling of each (media, tag), already maintained by ADR-0006, also carries the keys of a second
sparse, `KEYS_ONLY` GSI: `TagsByOwnerIndex`, `TagsByOwnerPK = {OWNER}`, `TagsByOwnerSK = {TAG}`.

- The key is **not unique**: a tag carried by 500 medias has 500 entries with the same key in the index. A DynamoDB
  GSI accepts duplicated keys; a `Query` returns all of them, in no particular order among themselves.
- Listing reads the index **page by page, skipping the duplicates**: each `Query` (`Limit = 100`) starts with
  `TagsByOwnerSK > {last tag read}`, so the remaining entries of a popular tag are jumped over in one step. The cost
  grows with the number of distinct tags, not with the number of tagged medias. Tags come out ordered by name, so
  grouped by namespace.
- Nothing is added to the write path: the sibling is written and deleted with the version guard of ADR-0006, and the
  index follows it.

## Considered options

1. **Scan the `TAG#` siblings.** Rejected: reads the whole table.
2. **Registry as a String Set of tags, added on every `AddTag`.** Nothing can tell when the last media loses a tag:
   removing it requires querying the `MediaByTagIndex` first, which is eventually consistent and races with a
   concurrent add on another media (the tag disappears while still used).
3. **Registry item per tag listing the media ids carrying it.** An add and a remove of the same media landing out of
   order need a version per member, and a 400 KB item caps a tag to ~10k medias.
4. **Counted registry item per tag (`{OWNER}#TAGS / TAG#{TAG}`, `MediaCount`).** This was the first implementation:
   the `#METADATA` update returned `ALL_OLD` to know whether the set changed, an atomic `ADD MediaCount ±1` counted
   the change, and the item was conditionally deleted at exactly zero. Exact under concurrency, but rejected in
   review because a drift is **never healed**: a lost response retried by the AWS SDK either loses a `+1` (the retried
   set update sees the tag already there) or counts the change twice (the retried `ADD` is not idempotent). An
   undercounted tag then disappears while a media still carries it; an overcounted one stays listed forever. Fixing
   it required a recount job, on top of the counter, the delete-at-zero and the change to the ADR-0006 helper.
5. **Owner-keyed GSI on the `TAG#` siblings, read with a skip-scan (chosen).** No new item, no counter, no change to
   the write path; it inherits the self-healing of the siblings.
6. **A cache of the tags, invalidated on removals or with a TTL.** Rejected: invalidating it under concurrency is the
   same problem as option 2, and a read of option 5 is cheap enough not to need a cache.

## Consequences

- The tag list has **the same guarantees as the `TAG#` siblings** (ADR-0006): a sibling stranded or orphaned by a
  failure between the two writes is fixed by the retry of the same operation, which mints a newer version. An orphan
  sibling lists a tag no media carries until then; opening it shows no media, because `FindMediasByTag` filters on the
  `#METADATA` set.
- The index is eventually consistent: a tag just added or removed can take a moment to appear in, or leave, the list.
- Each sibling write or delete also writes the index: one more write per tag toggle, negligible at the project's
  scale (tag writes are human clicks).
- A read costs one `Query` per page of 100 entries, plus one per tag carried by more medias than the rest of the page
  holds: a few KB per page.
- No backfill: siblings written before this index do not have its keys. Only `favorite` was used as a tag, and it is
  no longer one ([ADR-0007](0007-tags-belong-to-the-media-owner-favourites-are-user-likes.md)).
