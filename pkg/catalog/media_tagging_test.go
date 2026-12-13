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

func TestTagService_RenameTag(t *testing.T) {
	type fields struct {
		TagRepository         catalog.TagRepository
		MediaSearchRepository *CatalogInMemory
	}
	type args struct {
		owner ownermodel.Owner
		from  catalog.Tag
		to    catalog.Tag
	}
	tests := []struct {
		name       string
		fields     func() fields
		args       args
		want       int
		wantErr    assert.ErrorAssertionFunc
		expectTags map[catalog.MediaId][]string
	}{
		{
			name: "it should replace the tag on every media carrying it, keeping their other tags",
			fields: func() fields {
				store := NewCatalogInMemory(withMedias(tagAlbum,
					&catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{peopleLucas, placesBeach}},
					&catalog.MediaMeta{Id: "media-2", Tags: []catalog.Tag{peopleLucas}},
					&catalog.MediaMeta{Id: "media-3", Tags: []catalog.Tag{placesBeach}},
				))
				return fields{TagRepository: store, MediaSearchRepository: store}
			},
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
			fields: func() fields {
				store := NewCatalogInMemory(withMedias(tagAlbum,
					&catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{peopleLucas, peopleLuke}},
					&catalog.MediaMeta{Id: "media-2", Tags: []catalog.Tag{peopleLucas}},
					&catalog.MediaMeta{Id: "media-3", Tags: []catalog.Tag{peopleLuke}},
				))
				return fields{TagRepository: store, MediaSearchRepository: store}
			},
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
			fields: func() fields {
				store := NewCatalogInMemory(
					withMedias(tagAlbum, &catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{peopleLucas}}),
					withMedias(tagOtherAlbum, &catalog.MediaMeta{Id: "media-2", Tags: []catalog.Tag{peopleLucas}}),
				)
				return fields{TagRepository: store, MediaSearchRepository: store}
			},
			args:    args{owner: tagOwner, from: peopleLucas, to: peopleLuke},
			want:    1,
			wantErr: assert.NoError,
			expectTags: map[catalog.MediaId][]string{
				"media-1": {"people:luke"},
				"media-2": {"people:lucas"},
			},
		},
		{
			name: "it should rename nothing when no media carries the tag",
			fields: func() fields {
				store := NewCatalogInMemory(withMedias(tagAlbum, &catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{placesBeach}}))
				return fields{TagRepository: store, MediaSearchRepository: store}
			},
			args:    args{owner: tagOwner, from: peopleLucas, to: peopleLuke},
			want:    0,
			wantErr: assert.NoError,
			expectTags: map[catalog.MediaId][]string{
				"media-1": {"places:beach"},
			},
		},
		{
			name: "it should reject renaming a tag to itself",
			fields: func() fields {
				store := NewCatalogInMemory(withMedias(tagAlbum, &catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{peopleLuke}}))
				return fields{TagRepository: store, MediaSearchRepository: store}
			},
			args: args{owner: tagOwner, from: peopleLuke, to: peopleLuke},
			want: 0,
			wantErr: func(t assert.TestingT, err error, i ...interface{}) bool {
				return assert.ErrorIs(t, err, catalog.RenameTagToItselfError, i...)
			},
			expectTags: map[catalog.MediaId][]string{
				"media-1": {"people:luke"},
			},
		},
		{
			name: "it should keep the old tag on a media that couldn't be renamed, and rename the others",
			fields: func() fields {
				store := NewCatalogInMemory(withMedias(tagAlbum,
					&catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{peopleLucas}},
					&catalog.MediaMeta{Id: "media-2", Tags: []catalog.Tag{peopleLucas}},
				))
				return fields{
					TagRepository:         &catalogAddTagFailing{CatalogInMemory: store, FailingMediaId: "media-2", Err: tagStoreError},
					MediaSearchRepository: store,
				}
			},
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
			f := tt.fields()
			service := catalog.NewTagService(f.TagRepository, f.MediaSearchRepository)

			got, err := service.RenameTag(context.Background(), tt.args.owner, tt.args.from, tt.args.to)

			if tt.wantErr(t, err) {
				assert.Equal(t, tt.want, got)
			}
			assert.Equal(t, tt.expectTags, f.MediaSearchRepository.TagsByMedia())
		})
	}
}

func TestTagService_DeleteTag(t *testing.T) {
	type fields struct {
		TagRepository         *CatalogInMemory
		MediaSearchRepository *CatalogInMemory
	}
	type args struct {
		owner ownermodel.Owner
		tag   catalog.Tag
	}
	tests := []struct {
		name       string
		fields     func() fields
		args       args
		want       int
		wantErr    assert.ErrorAssertionFunc
		expectTags map[catalog.MediaId][]string
	}{
		{
			name: "it should remove the tag from every media carrying it, keeping their other tags",
			fields: func() fields {
				store := NewCatalogInMemory(withMedias(tagAlbum,
					&catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{peopleLucas, placesBeach}},
					&catalog.MediaMeta{Id: "media-2", Tags: []catalog.Tag{peopleLucas}},
				))
				return fields{TagRepository: store, MediaSearchRepository: store}
			},
			args:    args{owner: tagOwner, tag: peopleLucas},
			want:    2,
			wantErr: assert.NoError,
			expectTags: map[catalog.MediaId][]string{
				"media-1": {"places:beach"},
			},
		},
		{
			name: "it should not remove the tag from the medias of another owner",
			fields: func() fields {
				store := NewCatalogInMemory(
					withMedias(tagAlbum, &catalog.MediaMeta{Id: "media-1", Tags: []catalog.Tag{peopleLucas}}),
					withMedias(tagOtherAlbum, &catalog.MediaMeta{Id: "media-2", Tags: []catalog.Tag{peopleLucas}}),
				)
				return fields{TagRepository: store, MediaSearchRepository: store}
			},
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
			f := tt.fields()
			service := catalog.NewTagService(f.TagRepository, f.MediaSearchRepository)

			got, err := service.DeleteTag(context.Background(), tt.args.owner, tt.args.tag)

			if tt.wantErr(t, err) {
				assert.Equal(t, tt.want, got)
			}
			assert.Equal(t, tt.expectTags, f.MediaSearchRepository.TagsByMedia())
		})
	}
}
