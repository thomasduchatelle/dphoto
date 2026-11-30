package catalogdynamo

import (
	"context"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/attributevalue"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/thomasduchatelle/dphoto/pkg/awssupport/dynamotestutils"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

var (
	tagOwner    = ownermodel.Owner("tony@stark.com")
	tagHolidays = catalog.NewAlbumIdFromStrings("tony@stark.com", "/2024-01_Holiday")
	tagSummer   = catalog.NewAlbumIdFromStrings("tony@stark.com", "/2024-07_Summer")
	janMedia    = tagTestMedia(tagHolidays, "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "jan.jpg", time.Date(2024, 1, 2, 10, 0, 0, 0, time.UTC))
	aprMedia    = tagTestMedia(tagHolidays, "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc", "apr.jpg", time.Date(2024, 4, 2, 10, 0, 0, 0, time.UTC))
	julMedia    = tagTestMedia(tagSummer, "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb", "jul.jpg", time.Date(2024, 7, 2, 10, 0, 0, 0, time.UTC))
	tatooine    = mustTag("places:tatooine")
	peopleLuke  = mustTag("people:luke")
)

func mustTag(raw string) catalog.Tag {
	tag, err := catalog.NewTag(raw)
	if err != nil {
		panic(err)
	}
	return tag
}

func tagTestMedia(albumId catalog.AlbumId, sha256 string, filename string, dateTime time.Time) catalog.CreateMediaRequest {
	signature := catalog.MediaSignature{SignatureSha256: sha256, SignatureSize: len(filename)}
	return catalog.CreateMediaRequest{
		Id:         mustGenerateMediaId(catalog.GenerateMediaId(signature)),
		Signature:  signature,
		FolderName: albumId.FolderName,
		Filename:   filename,
		Type:       catalog.MediaTypeImage,
		Details:    catalog.MediaDetails{DateTime: dateTime},
	}
}

// tagIndexItem is the projection of a TAG# sibling that matters to the MediaByTagIndex.
type tagIndexItem struct {
	PK           string
	SK           string
	MediaByTagPK string
	MediaByTagSK string
	IndexVersion int64
}

func tagIndexItemOf(media catalog.CreateMediaRequest, tag catalog.Tag, version int64) tagIndexItem {
	return tagIndexItem{
		PK:           "tony@stark.com#MEDIA#" + string(media.Id),
		SK:           "TAG#" + tag.String(),
		MediaByTagPK: "TAG#tony@stark.com#" + tag.String(),
		MediaByTagSK: "MEDIA#" + media.Details.DateTime.Format(IsoTime) + "#" + string(media.Id),
		IndexVersion: version,
	}
}

// mediaItem is the #METADATA row of a media of tagOwner holding the raw values in its Tags set.
func mediaItem(media catalog.CreateMediaRequest, rawTags ...string) map[string]types.AttributeValue {
	item, err := marshalMedia(tagOwner, &media)
	if err != nil {
		panic(err)
	}
	if len(rawTags) > 0 {
		item["Tags"] = &types.AttributeValueMemberSS{Value: rawTags}
		item["IndexVersion"] = &types.AttributeValueMemberN{Value: "10"}
	}
	return item
}

// tagSibling is the TAG# sibling of a media of tagOwner, indexed in the MediaByTagIndex.
func tagSibling(media catalog.CreateMediaRequest, tag catalog.Tag, version int64) map[string]types.AttributeValue {
	item, err := marshalTag(tagOwner, media.Id, media.Details.DateTime, tag, version)
	if err != nil {
		panic(err)
	}
	return item
}

// taggedMediaContent is the content of the table for a media carrying the tags: its #METADATA row and one TAG# sibling
// per tag, stamped with versions 1, 2, ... (lower than the IndexVersion of the #METADATA).
func taggedMediaContent(media catalog.CreateMediaRequest, tags ...catalog.Tag) []map[string]types.AttributeValue {
	rawTags := make([]string, len(tags))
	content := make([]map[string]types.AttributeValue, 0, len(tags)+1)
	for i, tag := range tags {
		rawTags[i] = tag.String()
		content = append(content, tagSibling(media, tag, int64(i+1)))
	}
	return append(content, mediaItem(media, rawTags...))
}

func TestRepository_AddTag(t *testing.T) {
	dyn := dynamotestutils.NewTestContext(context.Background(), t)

	type args struct {
		owner   ownermodel.Owner
		mediaId catalog.MediaId
		tag     catalog.Tag
	}
	tests := []struct {
		name              string
		before            []map[string]types.AttributeValue
		args              args
		expectTags        map[catalog.MediaId][]string
		expectTagIndexes  []tagIndexItem
		expectTagRegistry map[string]int64
		wantErr           assert.ErrorAssertionFunc
	}{
		{
			name:       "it should store the tag on the media, loaded with the medias of the album, index it under the tag of the owner, and register it",
			before:     taggedMediaContent(janMedia),
			args:       args{owner: tagOwner, mediaId: janMedia.Id, tag: tatooine},
			expectTags: map[catalog.MediaId][]string{janMedia.Id: {"places:tatooine"}},
			expectTagIndexes: []tagIndexItem{{
				PK:           "tony@stark.com#MEDIA#" + string(janMedia.Id),
				SK:           "TAG#places:tatooine",
				MediaByTagPK: "TAG#tony@stark.com#places:tatooine",
				MediaByTagSK: "MEDIA#2024-01-02T10:00:00#" + string(janMedia.Id),
				IndexVersion: 1,
			}},
			expectTagRegistry: map[string]int64{"places:tatooine": 1},
			wantErr:           assert.NoError,
		},
		{
			name:              "it should keep the other tags of the media",
			before:            append(taggedMediaContent(janMedia, peopleLuke), registeredTag(peopleLuke, 1)),
			args:              args{owner: tagOwner, mediaId: janMedia.Id, tag: tatooine},
			expectTags:        map[catalog.MediaId][]string{janMedia.Id: {"people:luke", "places:tatooine"}},
			expectTagIndexes:  []tagIndexItem{tagIndexItemOf(janMedia, peopleLuke, 1), tagIndexItemOf(janMedia, tatooine, 11)},
			expectTagRegistry: map[string]int64{"people:luke": 1, "places:tatooine": 1},
			wantErr:           assert.NoError,
		},
		{
			name:              "it should count one more media carrying a tag already carried by another media",
			before:            slices.Concat(taggedMediaContent(janMedia), taggedMediaContent(julMedia, tatooine), []map[string]types.AttributeValue{registeredTag(tatooine, 1)}),
			args:              args{owner: tagOwner, mediaId: janMedia.Id, tag: tatooine},
			expectTags:        map[catalog.MediaId][]string{janMedia.Id: {"places:tatooine"}, julMedia.Id: {"places:tatooine"}},
			expectTagIndexes:  []tagIndexItem{tagIndexItemOf(janMedia, tatooine, 1), tagIndexItemOf(julMedia, tatooine, 1)},
			expectTagRegistry: map[string]int64{"places:tatooine": 2},
			wantErr:           assert.NoError,
		},
		{
			name:              "it should be idempotent when the media already carries the tag",
			before:            append(taggedMediaContent(janMedia, tatooine), registeredTag(tatooine, 1)),
			args:              args{owner: tagOwner, mediaId: janMedia.Id, tag: tatooine},
			expectTags:        map[catalog.MediaId][]string{janMedia.Id: {"places:tatooine"}},
			expectTagIndexes:  []tagIndexItem{tagIndexItemOf(janMedia, tatooine, 11)},
			expectTagRegistry: map[string]int64{"places:tatooine": 1},
			wantErr:           assert.NoError,
		},
		{
			name:              "it should ignore the legacy 'favorite' still in the tags of the media",
			before:            []map[string]types.AttributeValue{mediaItem(janMedia, "favorite")},
			args:              args{owner: tagOwner, mediaId: janMedia.Id, tag: peopleLuke},
			expectTags:        map[catalog.MediaId][]string{janMedia.Id: {"people:luke"}},
			expectTagIndexes:  []tagIndexItem{tagIndexItemOf(janMedia, peopleLuke, 11)},
			expectTagRegistry: map[string]int64{"people:luke": 1},
			wantErr:           assert.NoError,
		},
		{
			name: "it should take over the index item written before the index was keyed by owner and versioned",
			before: []map[string]types.AttributeValue{
				mediaItem(janMedia, tatooine.String()),
				legacyTagSibling(janMedia, tatooine),
				registeredTag(tatooine, 1),
			},
			args:              args{owner: tagOwner, mediaId: janMedia.Id, tag: tatooine},
			expectTags:        map[catalog.MediaId][]string{janMedia.Id: {"places:tatooine"}},
			expectTagIndexes:  []tagIndexItem{tagIndexItemOf(janMedia, tatooine, 11)},
			expectTagRegistry: map[string]int64{"places:tatooine": 1},
			wantErr:           assert.NoError,
		},
		{
			name:              "it should reject a media the owner does not have",
			before:            nil,
			args:              args{owner: tagOwner, mediaId: janMedia.Id, tag: tatooine},
			expectTags:        map[catalog.MediaId][]string{},
			expectTagIndexes:  nil,
			expectTagRegistry: map[string]int64{},
			wantErr: func(t assert.TestingT, err error, i ...interface{}) bool {
				return assert.ErrorIs(t, err, catalog.MediaNotFoundError, i...)
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			dyn := dyn.Subtest(t)
			require.NoError(t, dyn.WithDbContent(dyn.Ctx, tt.before))
			r := &Repository{client: dyn.Client, table: dyn.Table}

			err := r.AddTag(context.Background(), tt.args.owner, tt.args.mediaId, tt.args.tag)
			tt.wantErr(t, err)

			assert.Equal(t, tt.expectTags, tagsOfAlbumMedias(t, r))
			assert.ElementsMatch(t, tt.expectTagIndexes, tagIndexItems(t, dyn))
			assert.Equal(t, tt.expectTagRegistry, tagRegistry(t, dyn))
		})
	}
}

func TestRepository_RemoveTag(t *testing.T) {
	dyn := dynamotestutils.NewTestContext(context.Background(), t)

	type args struct {
		owner   ownermodel.Owner
		mediaId catalog.MediaId
		tag     catalog.Tag
	}
	tests := []struct {
		name              string
		before            []map[string]types.AttributeValue
		args              args
		expectTags        map[catalog.MediaId][]string
		expectTagIndexes  []tagIndexItem
		expectTagRegistry map[string]int64
		wantErr           assert.ErrorAssertionFunc
	}{
		{
			name:              "it should remove the tag and its index item, and keep the other tags",
			before:            append(taggedMediaContent(janMedia, tatooine, peopleLuke), registeredTag(tatooine, 1), registeredTag(peopleLuke, 1)),
			args:              args{owner: tagOwner, mediaId: janMedia.Id, tag: tatooine},
			expectTags:        map[catalog.MediaId][]string{janMedia.Id: {"people:luke"}},
			expectTagIndexes:  []tagIndexItem{tagIndexItemOf(janMedia, peopleLuke, 2)},
			expectTagRegistry: map[string]int64{"people:luke": 1},
			wantErr:           assert.NoError,
		},
		{
			name:              "it should leave no residual tag, index item, nor registered tag after removing the only tag",
			before:            append(taggedMediaContent(janMedia, tatooine), registeredTag(tatooine, 1)),
			args:              args{owner: tagOwner, mediaId: janMedia.Id, tag: tatooine},
			expectTags:        map[catalog.MediaId][]string{},
			expectTagIndexes:  nil,
			expectTagRegistry: map[string]int64{},
			wantErr:           assert.NoError,
		},
		{
			name:              "it should keep the tag registered while another media carries it",
			before:            slices.Concat(taggedMediaContent(janMedia, tatooine), taggedMediaContent(julMedia, tatooine), []map[string]types.AttributeValue{registeredTag(tatooine, 2)}),
			args:              args{owner: tagOwner, mediaId: janMedia.Id, tag: tatooine},
			expectTags:        map[catalog.MediaId][]string{julMedia.Id: {"places:tatooine"}},
			expectTagIndexes:  []tagIndexItem{tagIndexItemOf(julMedia, tatooine, 1)},
			expectTagRegistry: map[string]int64{"places:tatooine": 1},
			wantErr:           assert.NoError,
		},
		{
			name:              "it should be idempotent when the media does not carry the tag",
			before:            append(taggedMediaContent(janMedia, peopleLuke), registeredTag(peopleLuke, 1)),
			args:              args{owner: tagOwner, mediaId: janMedia.Id, tag: tatooine},
			expectTags:        map[catalog.MediaId][]string{janMedia.Id: {"people:luke"}},
			expectTagIndexes:  []tagIndexItem{tagIndexItemOf(janMedia, peopleLuke, 1)},
			expectTagRegistry: map[string]int64{"people:luke": 1},
			wantErr:           assert.NoError,
		},
		{
			name:              "it should succeed when the media does not exist",
			before:            []map[string]types.AttributeValue{registeredTag(tatooine, 1)},
			args:              args{owner: tagOwner, mediaId: janMedia.Id, tag: tatooine},
			expectTags:        map[catalog.MediaId][]string{},
			expectTagIndexes:  nil,
			expectTagRegistry: map[string]int64{"places:tatooine": 1},
			wantErr:           assert.NoError,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			dyn := dyn.Subtest(t)
			require.NoError(t, dyn.WithDbContent(dyn.Ctx, tt.before))
			r := &Repository{client: dyn.Client, table: dyn.Table}

			err := r.RemoveTag(context.Background(), tt.args.owner, tt.args.mediaId, tt.args.tag)
			tt.wantErr(t, err)

			assert.Equal(t, tt.expectTags, tagsOfAlbumMedias(t, r))
			assert.ElementsMatch(t, tt.expectTagIndexes, tagIndexItems(t, dyn))
			assert.Equal(t, tt.expectTagRegistry, tagRegistry(t, dyn))
		})
	}
}

func TestRepository_AddTag_concurrentTagsOnTheSameMediaAllPersist(t *testing.T) {
	dyn := dynamotestutils.NewTestContext(context.Background(), t)
	require.NoError(t, dyn.WithDbContent(dyn.Ctx, taggedMediaContent(janMedia)))
	r := &Repository{client: dyn.Client, table: dyn.Table}

	tags := []catalog.Tag{tatooine, peopleLuke, mustTag("people:leia"), mustTag("places:naboo")}
	start := make(chan struct{})
	errs := make([]error, len(tags))
	var wg sync.WaitGroup
	for i, tag := range tags {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			errs[i] = r.AddTag(context.Background(), tagOwner, janMedia.Id, tag)
		}()
	}
	close(start)
	wg.Wait()

	for _, err := range errs {
		require.NoError(t, err)
	}
	assert.Equal(t, map[catalog.MediaId][]string{janMedia.Id: {"people:leia", "people:luke", "places:naboo", "places:tatooine"}}, tagsOfAlbumMedias(t, r))
	assert.Len(t, tagIndexItems(t, dyn), len(tags))
}

func TestRepository_FindMediasByTag(t *testing.T) {
	dyn := dynamotestutils.NewTestContext(context.Background(), t)

	type args struct {
		owner ownermodel.Owner
		tag   catalog.Tag
	}
	tests := []struct {
		name    string
		before  []map[string]types.AttributeValue
		args    args
		want    []*catalog.MediaWithAlbum
		wantErr assert.ErrorAssertionFunc
	}{
		{
			name: "it should return every media carrying the tag, across albums, newest first, with its album and its full tag set",
			before: slices.Concat(
				taggedMediaContent(janMedia, tatooine, peopleLuke),
				taggedMediaContent(aprMedia, tatooine),
				taggedMediaContent(julMedia, tatooine),
			),
			args: args{owner: tagOwner, tag: tatooine},
			want: []*catalog.MediaWithAlbum{
				mediaWithAlbum(tagSummer, julMedia, tatooine),
				mediaWithAlbum(tagHolidays, aprMedia, tatooine),
				mediaWithAlbum(tagHolidays, janMedia, peopleLuke, tatooine),
			},
			wantErr: assert.NoError,
		},
		{
			name:    "it should return no media when none carries the tag",
			before:  taggedMediaContent(janMedia, peopleLuke),
			args:    args{owner: tagOwner, tag: tatooine},
			want:    nil,
			wantErr: assert.NoError,
		},
		{
			name: "it should drop a media whose tags no longer carry the tag, when its index item has been left behind",
			before: slices.Concat(
				taggedMediaContent(janMedia, tatooine),
				[]map[string]types.AttributeValue{mediaItem(julMedia), tagSibling(julMedia, tatooine, 1)},
			),
			args:    args{owner: tagOwner, tag: tatooine},
			want:    []*catalog.MediaWithAlbum{mediaWithAlbum(tagHolidays, janMedia, tatooine)},
			wantErr: assert.NoError,
		},
		{
			name:    "it should ignore the legacy 'favorite' still in the tags of the media",
			before:  []map[string]types.AttributeValue{mediaItem(janMedia, peopleLuke.String(), "favorite"), tagSibling(janMedia, peopleLuke, 1)},
			args:    args{owner: tagOwner, tag: peopleLuke},
			want:    []*catalog.MediaWithAlbum{mediaWithAlbum(tagHolidays, janMedia, peopleLuke)},
			wantErr: assert.NoError,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			dyn := dyn.Subtest(t)
			require.NoError(t, dyn.WithDbContent(dyn.Ctx, tt.before))
			r := &Repository{client: dyn.Client, table: dyn.Table}

			got, err := r.FindMediasByTag(context.Background(), tt.args.owner, tt.args.tag)
			if !tt.wantErr(t, err) {
				return
			}

			for _, media := range got {
				slices.SortFunc(media.Tags, func(a, b catalog.Tag) int { return strings.Compare(a.String(), b.String()) })
			}
			assert.Equal(t, tt.want, got)
		})
	}
}

func TestSortNewestFirst(t *testing.T) {
	jan := &catalog.MediaWithAlbum{MediaMeta: catalog.MediaMeta{Id: "media-jan", Details: catalog.MediaDetails{DateTime: time.Date(2024, 1, 2, 10, 0, 0, 0, time.UTC)}}}
	julA := &catalog.MediaWithAlbum{MediaMeta: catalog.MediaMeta{Id: "media-jul-a", Details: catalog.MediaDetails{DateTime: time.Date(2024, 7, 2, 10, 0, 0, 0, time.UTC)}}}
	julB := &catalog.MediaWithAlbum{MediaMeta: catalog.MediaMeta{Id: "media-jul-b", Details: catalog.MediaDetails{DateTime: time.Date(2024, 7, 2, 10, 0, 0, 0, time.UTC)}}}
	dec := &catalog.MediaWithAlbum{MediaMeta: catalog.MediaMeta{Id: "media-dec", Details: catalog.MediaDetails{DateTime: time.Date(2024, 12, 2, 10, 0, 0, 0, time.UTC)}}}

	type args struct {
		medias []*catalog.MediaWithAlbum
	}
	tests := []struct {
		name string
		args args
		want []*catalog.MediaWithAlbum
	}{
		{
			name: "it should keep the medias already read newest first",
			args: args{medias: []*catalog.MediaWithAlbum{dec, julB, julA, jan}},
			want: []*catalog.MediaWithAlbum{dec, julB, julA, jan},
		},
		{
			name: "it should order newest first the medias read oldest first",
			args: args{medias: []*catalog.MediaWithAlbum{jan, julA, julB, dec}},
			want: []*catalog.MediaWithAlbum{dec, julB, julA, jan},
		},
		{
			name: "it should order newest first the medias read in an arbitrary order",
			args: args{medias: []*catalog.MediaWithAlbum{julA, jan, dec, julB}},
			want: []*catalog.MediaWithAlbum{dec, julB, julA, jan},
		},
		{
			name: "it should accept an empty list",
			args: args{medias: nil},
			want: nil,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			sortNewestFirst(tt.args.medias)
			assert.Equal(t, tt.want, tt.args.medias)
		})
	}
}

// legacyTagSibling is a TAG# sibling as written before the index was keyed by owner ({OWNER}#{TAG}) and guarded by
// IndexVersion (it carried a TagVersion instead).
func legacyTagSibling(media catalog.CreateMediaRequest, tag catalog.Tag) map[string]types.AttributeValue {
	item := tagSibling(media, tag, 0)
	delete(item, "IndexVersion")
	item["TagVersion"] = &types.AttributeValueMemberN{Value: "3"}
	item["MediaByTagPK"] = &types.AttributeValueMemberS{Value: "tony@stark.com#" + tag.String()}
	return item
}

func mediaWithAlbum(albumId catalog.AlbumId, media catalog.CreateMediaRequest, sortedTags ...catalog.Tag) *catalog.MediaWithAlbum {
	return &catalog.MediaWithAlbum{
		MediaMeta: catalog.MediaMeta{
			Id:        media.Id,
			Signature: media.Signature,
			Filename:  media.Filename,
			Type:      media.Type,
			Details:   media.Details,
			Tags:      sortedTags,
		},
		AlbumId: albumId,
	}
}

// tagsOfAlbumMedias reads the tags of the medias of tagOwner as list-medias does: with the medias of their album.
func tagsOfAlbumMedias(t *testing.T, r *Repository) map[catalog.MediaId][]string {
	medias, err := r.FindMedias(context.Background(), catalog.NewFindMediaRequest(tagOwner).WithAlbum(tagHolidays.FolderName, tagSummer.FolderName))
	require.NoError(t, err)

	tags := make(map[catalog.MediaId][]string)
	for _, media := range medias {
		if len(media.Tags) > 0 {
			values := make([]string, len(media.Tags))
			for i, tag := range media.Tags {
				values[i] = tag.String()
			}
			slices.Sort(values)
			tags[media.Id] = values
		}
	}
	return tags
}

func tagIndexItems(t *testing.T, dyn *dynamotestutils.DynamodbTestContext) []tagIndexItem {
	items, err := dyn.Got(dyn.Ctx)
	require.NoError(t, err)

	var tags []tagIndexItem
	for _, item := range items {
		var record tagIndexItem
		require.NoError(t, attributevalue.UnmarshalMap(item, &record))
		if strings.Contains(record.PK, "#MEDIA#") && strings.HasPrefix(record.SK, "TAG#") {
			tags = append(tags, record)
		}
	}
	return tags
}

// registeredTag is the item of the tag registry of tagOwner counting the medias carrying the tag.
func registeredTag(tag catalog.Tag, mediaCount int64) map[string]types.AttributeValue {
	item, err := attributevalue.MarshalMap(TagRegistryRecord{
		TablePk:    TagRegistryPrimaryKey(tagOwner, tag),
		Tag:        tag.String(),
		MediaCount: mediaCount,
	})
	if err != nil {
		panic(err)
	}
	return item
}

// tagRegistry is the count of medias of each tag registered for tagOwner.
func tagRegistry(t *testing.T, dyn *dynamotestutils.DynamodbTestContext) map[string]int64 {
	items, err := dyn.Got(dyn.Ctx)
	require.NoError(t, err)

	registry := make(map[string]int64)
	for _, item := range items {
		var record TagRegistryRecord
		require.NoError(t, attributevalue.UnmarshalMap(item, &record))
		if record.PK == "tony@stark.com#TAGS" {
			registry[record.Tag] = record.MediaCount
		}
	}
	return registry
}
