DynamoDB Schema
=======================================

Data entries is consolidated into a single table, documented here for readability purpose.

Schema
---------------------------------------

### Entries

| PK                       | SK                                          | Description                                              | Module               |
|--------------------------|---------------------------------------------|----------------------------------------------------------|----------------------|
| {OWNER}#ALBUM            | ALBUM#{FOLDER_NAME}                         | Album metadata                                           | catalogdynamo        |
| {OWNER}#ALBUM            | ALBUM#{FOLDER_NAME}#COVERS                  | Album covers (whole ordered set, up to 4) as one item. Moves to the new SK on folder-change rename; unchanged on in-place rename; deleted when the album is deleted. | catalogdynamo        |
| {OWNER}#MEDIA#{id}       | #METADATA                                   | Media metadata, including two **String Sets** that are **sources of truth** loaded alongside the media when an album is read: `Tags` (the owner's tags, always `namespace:value`) and `FavoritedBy` (the `UserId` of every user who liked the media). Both are added/removed with an atomic `ADD`/`DELETE` set update, so concurrent writers merge instead of clobbering. The same update bumps `IndexVersion`, a monotonic counter shared by tags and favorites, stamped onto the TAG# / FAVORITE# sibling. A value of `Tags` that is no longer a valid tag (the legacy bare `favorite`) is ignored on read with a WARN. The legacy `TagVersion` attribute is no longer read. | catalogdynamo        | 
| {OWNER}#MEDIA#{id}       | TAG#{TAG}                                   | One derived index item per (media, tag) ; sibling of the media, carries MediaId and the `IndexVersion` it was last written with (no album reference). Feeds the MediaByTagIndex GSI under `TAG#{OWNER}#{TAG}`. On add/remove the set is updated first (minting a version), then the sibling is reconciled with a conditional write that only wins over an older `IndexVersion`, so a stale concurrent add/remove of the same tag can never leave the tag in the set while deleting its sibling. A failure between the two writes can leave an orphan sibling, which `FindMediasByTag` drops (and WARN-logs) by checking each candidate against the `#METADATA` set. See [ADR-0006](docs/adr/0006-media-tag-writes-version-guarded-not-transactional.md). | catalogdynamo        |
| {OWNER}#MEDIA#{id}       | FAVORITE#{USER}                             | One derived index item per (media, user who liked it) ; sibling of the media, carries MediaId, UserId, and `IndexVersion`. Feeds the MediaByTagIndex GSI under `FAVORITE#{USER}`. Written and reconciled exactly like the TAG# siblings, from the `FavoritedBy` set. See [ADR-0007](docs/adr/0007-tags-belong-to-the-media-owner-favourites-are-user-likes.md). | catalogdynamo        |
| {OWNER}#MEDIA#{id}       | LOCATION#                                   | Media location if the archive                            | archivedynamo        |
| USER#{EMAIL}             | SCOPE#{TYPE}#{RESOURCE OWNER}#{RESOURCE ID} | Scopes allowed for a user (ownership, shared, ...)       | aclscopedynamodb     |
| USER#{EMAIL}             | IDENTITY#                                   | Details about the user (name, picture, ...)              | aclidentitydynamodb  |
| USER#{EMAIL}#ALBUMS_VIEW | OWNED#{OWNER}#{FOLDER_NAME}                 | (view) album summary for an album owned by the user: count + display fields (name/start/end)                   | catalogviewsdynamodb |
| USER#{EMAIL}#ALBUMS_VIEW | OWNED#{OWNER}#{FOLDER_NAME}#COVERS          | (view) covers (0-4) of an album owned by the user, sibling of the summary row                                  | catalogviewsdynamodb |
| USER#{EMAIL}#ALBUMS_VIEW | VISITOR#{OWNER}#{FOLDER_NAME}               | (view) album summary for an album shared with the user: count + display fields (name/start/end)                | catalogviewsdynamodb |
| USER#{EMAIL}#ALBUMS_VIEW | VISITOR#{OWNER}#{FOLDER_NAME}#COVERS        | (view) covers (0-4) of an album shared with the user, sibling of the summary row                               | catalogviewsdynamodb |
| REFRESH#{TOKEN}          | #REFRESH_SPEC                               | Refresh token                                            | aclrefreshdynamodb   |

### Global indexes

[create_update_table.go](pkg/awssupport/appdynamodb/create_update_table.go)

| Name                   | PK name / SK name              | PK                                      | SK                                          | Description                                                                                      |
|------------------------|--------------------------------|-----------------------------------------|---------------------------------------------|--------------------------------------------------------------------------------------------------|
| AlbumIndex             | AlbumIndexPK / AlbumIndexSK    | {OWNER}#{FOLDER_NAME}                   | #METADATA ; MEDIA#{DATETIME}#{ID}           | Catalog - Find medias of an album in one query ; each media carries its tags and favorites in `#METADATA` |
| ReverseLocationIndex   | LocationKeyPrefix / LocationId | {S3 KEY (WITHOUT FILE NAME)}            | {MEDIA ID}                                  | Archive - Warmup cache                                                                           |
| ReverseGrantIndex      | ResourceOwner / SK             | {OWNER}                                 | SCOPE#{TYPE}#{RESOURCE OWNER}#{RESOURCE ID} | ACL - list to whom resources are shared                                                          |
| RefreshTokenExpiration | SK / AbsoluteExpiryTime        | #REFRESH_SPEC                           | {DATETIME}                                  | OAuth - housekeeping old refresh token                                                           |
| AlbumViewByAlbumIndex  | AlbumViewIndexPK / SK          | ALBUM#{OWNER}#{FOLDER_NAME}#ALBUMS_VIEW | {AVAILABILITY_TYPE}#{OWNER}#{FOLDER_NAME}   | View - list every viewer row of an album (drives event-driven updates without an ACL round-trip) |
| MediaByTagIndex        | MediaByTagPK / MediaByTagSK    | TAG#{OWNER}#{TAG} ; FAVORITE#{USER}     | MEDIA#{DATETIME}#{MEDIA ID}                 | Catalog - list every media carrying a tag for an owner, or liked by a user, across albums, in O(matches), newest first (queried backwards). The `TAG#` and `FAVORITE#` prefixes keep both key spaces apart (owners and users are both emails). The `DATETIME` is the media date read from `#METADATA` when the tag or the like is added (a media date never changes). Projection `KEYS_ONLY`: the reader derives the media id from the SK then batch-reads each `#METADATA` for the real attributes ; the batch-read loses the index order, so the reader sorts the result again by date DESC (then id DESC). Items written before the SK carried the date (`MEDIA#{MEDIA ID}`) are dropped by the reader with a WARN ; re-tagging the media rewrites them. Items written with the previous `{OWNER}#{TAG}` key are left behind and never queried. |
