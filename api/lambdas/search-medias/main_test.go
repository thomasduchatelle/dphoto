package main

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/thomasduchatelle/dphoto/api/lambdas/common"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

var (
	tonyOwner  = ownermodel.Owner("tony@stark.com")
	tony       = usermodel.CurrentUser{UserId: "tony@stark.com", Owner: &tonyOwner}
	pepper     = usermodel.CurrentUser{UserId: "pepper@stark.com"}
	holidays   = catalog.NewAlbumIdFromStrings(tonyOwner.Value(), "/2024-01_Holiday")
	mediaTime  = time.Date(2024, 1, 2, 10, 0, 0, 0, time.UTC)
	peopleLuke = mustTag("people:luke")
)

func mustTag(raw string) catalog.Tag {
	tag, err := catalog.NewTag(raw)
	if err != nil {
		panic(err)
	}
	return tag
}

func TestParseSearchRequest(t *testing.T) {
	isSingleTagOnlyError := func(t assert.TestingT, err error, i ...interface{}) bool {
		return assert.ErrorIs(t, err, singleTagOnlyError, i...)
	}
	isTagWithoutNamespaceError := func(t assert.TestingT, err error, i ...interface{}) bool {
		return assert.ErrorIs(t, err, catalog.TagWithoutNamespaceError, i...)
	}

	type args struct {
		query map[string]string
	}
	tests := []struct {
		name    string
		args    args
		want    searchRequest
		wantErr assert.ErrorAssertionFunc
	}{
		{
			name:    "it should search the favorites of the current user",
			args:    args{query: map[string]string{"tags": "favorite"}},
			want:    searchRequest{favorite: true},
			wantErr: assert.NoError,
		},
		{
			name:    "it should search the medias carrying the tag, normalised",
			args:    args{query: map[string]string{"tags": "People:Luke"}},
			want:    searchRequest{tag: peopleLuke},
			wantErr: assert.NoError,
		},
		{
			name:    "it should restrict the search to the owner",
			args:    args{query: map[string]string{"tags": "favorite", "owner": "tony@stark.com"}},
			want:    searchRequest{favorite: true, owner: &tonyOwner},
			wantErr: assert.NoError,
		},
		{
			name:    "it should reject a search without tag",
			args:    args{query: map[string]string{"owner": "tony@stark.com"}},
			wantErr: isSingleTagOnlyError,
		},
		{
			name:    "it should reject a search with an empty tag",
			args:    args{query: map[string]string{"tags": ""}},
			wantErr: isSingleTagOnlyError,
		},
		{
			name:    "it should reject a search with several tags",
			args:    args{query: map[string]string{"tags": "favorite,people:luke"}},
			wantErr: isSingleTagOnlyError,
		},
		{
			name:    "it should reject a tag without namespace",
			args:    args{query: map[string]string{"tags": "luke"}},
			wantErr: isTagWithoutNamespaceError,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := parseSearchRequest(tt.args.query)
			if !tt.wantErr(t, err) {
				return
			}
			assert.Equal(t, tt.want, got)
		})
	}
}

func TestConvertMediasForREST(t *testing.T) {
	media := &catalog.MediaWithAlbum{
		MediaMeta: catalog.MediaMeta{
			Id:          "media-1",
			Type:        catalog.MediaTypeImage,
			Filename:    "beach.jpg",
			Details:     catalog.MediaDetails{DateTime: mediaTime, Make: "Canon", Model: "EOS"},
			Tags:        []catalog.Tag{peopleLuke},
			FavoritedBy: []usermodel.UserId{pepper.UserId, "natasha@romanoff.com"},
		},
		AlbumId: holidays,
	}

	type args struct {
		currentUser usermodel.CurrentUser
		medias      []*catalog.MediaWithAlbum
	}
	tests := []struct {
		name string
		args args
		want []Media
	}{
		{
			name: "it should return the media as owned, with its tags and the users who liked it, to its owner",
			args: args{currentUser: tony, medias: []*catalog.MediaWithAlbum{media}},
			want: []Media{{
				Media: common.Media{
					Id:          "media-1",
					Type:        "IMAGE",
					Filename:    "beach.jpg",
					Time:        mediaTime,
					Source:      "Canon EOS",
					Owned:       true,
					Tags:        []string{"people:luke"},
					Favorited:   false,
					FavoritedBy: []string{"pepper@stark.com", "natasha@romanoff.com"},
				},
				AlbumId: AlbumId{Owner: "tony@stark.com", FolderName: "/2024-01_Holiday"},
			}},
		},
		{
			name: "it should not return the tags to a visitor, and split their like from the likes of the other users",
			args: args{currentUser: pepper, medias: []*catalog.MediaWithAlbum{media}},
			want: []Media{{
				Media: common.Media{
					Id:          "media-1",
					Type:        "IMAGE",
					Filename:    "beach.jpg",
					Time:        mediaTime,
					Source:      "Canon EOS",
					Favorited:   true,
					FavoritedBy: []string{"natasha@romanoff.com"},
				},
				AlbumId: AlbumId{Owner: "tony@stark.com", FolderName: "/2024-01_Holiday"},
			}},
		},
		{
			name: "it should return an empty list when no media has been found",
			args: args{currentUser: tony, medias: nil},
			want: []Media{},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			assert.Equal(t, tt.want, convertMediasForREST(tt.args.currentUser, tt.args.medias))
		})
	}
}
