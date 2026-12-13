package catalog_test

import (
	"context"
	"testing"

	"github.com/pkg/errors"
	"github.com/stretchr/testify/assert"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

var (
	tagOwner      = ownermodel.Owner("tony@stark.com")
	tagOtherOwner = ownermodel.Owner("natasha@romanoff.com")
	tagAlbum      = catalog.NewAlbumIdFromStrings("tony@stark.com", "/2024-01_Holiday")
	tagOtherAlbum = catalog.NewAlbumIdFromStrings("natasha@romanoff.com", "/2024-01_Holiday")
	peopleLucas   = mustTag("people:lucas")
	peopleLuke    = mustTag("people:luke")
	placesBeach   = mustTag("places:beach")
	tagStoreError = errors.New("tag store unavailable")
)

type tagRepositoryFake interface {
	catalog.TagRepository
	TagsByMedia() map[catalog.MediaId][]string
	StaleTagIndex() map[catalog.Tag][]catalog.MediaId
}

func TestTagService_RenameTag(t *testing.T) {
	type fields struct {
		TagRepository tagRepositoryFake
	}
	type args struct {
		owner ownermodel.Owner
		from  catalog.Tag
		to    catalog.Tag
	}
	tests := []struct {
		name                string
		fields              fields
		args                args
		want                int
		wantErr             assert.ErrorAssertionFunc
		expectTags          map[catalog.MediaId][]string
		expectStaleTagIndex map[catalog.Tag][]catalog.MediaId
	}{
		{
			name: "it should replace the tag on every media carrying it, keeping their other tags",
			fields: fields{TagRepository: NewCatalogInMemory(withMedias(tagAlbum,
				&catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{peopleLucas, placesBeach}},
				&catalog.MediaMeta{Id: "media-2", Tags: []catalog.Tag{peopleLucas}},
				&catalog.MediaMeta{Id: "media-3", Tags: []catalog.Tag{placesBeach}},
			))},
			args:    args{owner: tagOwner, from: peopleLucas, to: peopleLuke},
			want:    2,
			wantErr: assert.NoError,
			expectTags: map[catalog.MediaId][]string{
				"media-1": {"people:luke", "places:beach"},
				"media-2": {"people:luke"},
				"media-3": {"places:beach"},
			},
		},
		{
			name: "it should merge the tag into the new tag when some medias already carry it",
			fields: fields{TagRepository: NewCatalogInMemory(withMedias(tagAlbum,
				&catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{peopleLucas, peopleLuke}},
				&catalog.MediaMeta{Id: "media-2", Tags: []catalog.Tag{peopleLucas}},
				&catalog.MediaMeta{Id: "media-3", Tags: []catalog.Tag{peopleLuke}},
			))},
			args:    args{owner: tagOwner, from: peopleLucas, to: peopleLuke},
			want:    2,
			wantErr: assert.NoError,
			expectTags: map[catalog.MediaId][]string{
				"media-1": {"people:luke"},
				"media-2": {"people:luke"},
				"media-3": {"people:luke"},
			},
		},
		{
			name: "it should not rename the tag on the medias of another owner",
			fields: fields{TagRepository: NewCatalogInMemory(
				withMedias(tagAlbum, &catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{peopleLucas}}),
				withMedias(tagOtherAlbum, &catalog.MediaMeta{Id: "media-2", Tags: []catalog.Tag{peopleLucas}}),
			)},
			args:    args{owner: tagOwner, from: peopleLucas, to: peopleLuke},
			want:    1,
			wantErr: assert.NoError,
			expectTags: map[catalog.MediaId][]string{
				"media-1": {"people:luke"},
				"media-2": {"people:lucas"},
			},
		},
		{
			name:    "it should rename nothing when no media carries the tag",
			fields:  fields{TagRepository: NewCatalogInMemory(withMedias(tagAlbum, &catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{placesBeach}}))},
			args:    args{owner: tagOwner, from: peopleLucas, to: peopleLuke},
			want:    0,
			wantErr: assert.NoError,
			expectTags: map[catalog.MediaId][]string{
				"media-1": {"places:beach"},
			},
		},
		{
			name: "it should clean the index left behind by an interrupted rename, without tagging the media again",
			fields: fields{TagRepository: NewCatalogInMemory(withMedias(tagAlbum,
				&catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{peopleLucas}},
				&catalog.MediaMeta{Id: "media-2", Tags: []catalog.Tag{peopleLuke}},
			)).withStaleTagIndex(peopleLucas, "media-2")},
			args:    args{owner: tagOwner, from: peopleLucas, to: peopleLuke},
			want:    1,
			wantErr: assert.NoError,
			expectTags: map[catalog.MediaId][]string{
				"media-1": {"people:luke"},
				"media-2": {"people:luke"},
			},
			expectStaleTagIndex: nil,
		},
		{
			name: "it should not add the new tag to a media the old tag was removed from, when its index has been left behind",
			fields: fields{TagRepository: NewCatalogInMemory(withMedias(tagAlbum,
				&catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{placesBeach}},
			)).withStaleTagIndex(peopleLucas, "media-1")},
			args:    args{owner: tagOwner, from: peopleLucas, to: peopleLuke},
			want:    0,
			wantErr: assert.NoError,
			expectTags: map[catalog.MediaId][]string{
				"media-1": {"places:beach"},
			},
			expectStaleTagIndex: nil,
		},
		{
			name:   "it should reject renaming a tag to itself",
			fields: fields{TagRepository: NewCatalogInMemory(withMedias(tagAlbum, &catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{peopleLuke}}))},
			args:   args{owner: tagOwner, from: peopleLuke, to: peopleLuke},
			want:   0,
			wantErr: func(t assert.TestingT, err error, i ...interface{}) bool {
				return assert.ErrorIs(t, err, catalog.RenameTagToItselfError, i...)
			},
			expectTags: map[catalog.MediaId][]string{
				"media-1": {"people:luke"},
			},
		},
		{
			name: "it should keep the old tag on a media that couldn't be renamed, and rename the others",
			fields: fields{TagRepository: &catalogAddTagFailing{
				CatalogInMemory: NewCatalogInMemory(withMedias(tagAlbum,
					&catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{peopleLucas}},
					&catalog.MediaMeta{Id: "media-2", Tags: []catalog.Tag{peopleLucas}},
				)),
				FailingMediaId: "media-2",
				Err:            tagStoreError,
			}},
			args: args{owner: tagOwner, from: peopleLucas, to: peopleLuke},
			want: 1,
			wantErr: func(t assert.TestingT, err error, i ...interface{}) bool {
				return assert.ErrorIs(t, err, tagStoreError, i...)
			},
			expectTags: map[catalog.MediaId][]string{
				"media-1": {"people:luke"},
				"media-2": {"people:lucas"},
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			service := catalog.NewTagService(tt.fields.TagRepository)

			got, err := service.RenameTag(context.Background(), tt.args.owner, tt.args.from, tt.args.to)

			if tt.wantErr(t, err) {
				assert.Equal(t, tt.want, got)
			}
			assert.Equal(t, tt.expectTags, tt.fields.TagRepository.TagsByMedia(), "tags of the medias")
			assert.Equal(t, tt.expectStaleTagIndex, tt.fields.TagRepository.StaleTagIndex(), "stale tag index")
		})
	}
}

func TestTagService_DeleteTag(t *testing.T) {
	type fields struct {
		TagRepository tagRepositoryFake
	}
	type args struct {
		owner ownermodel.Owner
		tag   catalog.Tag
	}
	tests := []struct {
		name                string
		fields              fields
		args                args
		want                int
		wantErr             assert.ErrorAssertionFunc
		expectTags          map[catalog.MediaId][]string
		expectStaleTagIndex map[catalog.Tag][]catalog.MediaId
	}{
		{
			name: "it should remove the tag from every media carrying it, keeping their other tags",
			fields: fields{TagRepository: NewCatalogInMemory(withMedias(tagAlbum,
				&catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{peopleLucas, placesBeach}},
				&catalog.MediaMeta{Id: "media-2", Tags: []catalog.Tag{peopleLucas}},
			))},
			args:    args{owner: tagOwner, tag: peopleLucas},
			want:    2,
			wantErr: assert.NoError,
			expectTags: map[catalog.MediaId][]string{
				"media-1": {"places:beach"},
			},
		},
		{
			name: "it should clean the index left behind by an interrupted deletion",
			fields: fields{TagRepository: NewCatalogInMemory(withMedias(tagAlbum,
				&catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{placesBeach}},
			)).withStaleTagIndex(peopleLucas, "media-1")},
			args:    args{owner: tagOwner, tag: peopleLucas},
			want:    0,
			wantErr: assert.NoError,
			expectTags: map[catalog.MediaId][]string{
				"media-1": {"places:beach"},
			},
			expectStaleTagIndex: nil,
		},
		{
			name: "it should not remove the tag from the medias of another owner",
			fields: fields{TagRepository: NewCatalogInMemory(
				withMedias(tagAlbum, &catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{peopleLucas}}),
				withMedias(tagOtherAlbum, &catalog.MediaMeta{Id: "media-2", Tags: []catalog.Tag{peopleLucas}}),
			)},
			args:    args{owner: tagOwner, tag: peopleLucas},
			want:    1,
			wantErr: assert.NoError,
			expectTags: map[catalog.MediaId][]string{
				"media-2": {"people:lucas"},
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			service := catalog.NewTagService(tt.fields.TagRepository)

			got, err := service.DeleteTag(context.Background(), tt.args.owner, tt.args.tag)

			if tt.wantErr(t, err) {
				assert.Equal(t, tt.want, got)
			}
			assert.Equal(t, tt.expectTags, tt.fields.TagRepository.TagsByMedia(), "tags of the medias")
			assert.Equal(t, tt.expectStaleTagIndex, tt.fields.TagRepository.StaleTagIndex(), "stale tag index")
		})
	}
}
