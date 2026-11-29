package main

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

var (
	albumOwner   = ownermodel.Owner("owner-1")
	visitorOwner = ownermodel.Owner("owner-2")
	albumId      = catalog.AlbumId{Owner: albumOwner, FolderName: catalog.NewFolderName("/2024-summer")}
	mediaTime    = time.Date(2024, 7, 14, 10, 0, 0, 0, time.UTC)
)

func mustTag(t *testing.T, raw string) catalog.Tag {
	tag, err := catalog.NewTag(raw)
	if err != nil {
		t.Fatal(err)
	}
	return tag
}

func TestConvertMediasForREST(t *testing.T) {
	taggedMedia := &catalog.MediaMeta{
		Id:       "media-1",
		Type:     catalog.MediaTypeImage,
		Filename: "beach.jpg",
		Details:  catalog.MediaDetails{DateTime: mediaTime, Make: "Canon", Model: "EOS"},
		Tags:     []catalog.Tag{mustTag(t, "people:luke"), mustTag(t, "place:tatooine")},
	}

	type args struct {
		currentUser usermodel.CurrentUser
		albumId     catalog.AlbumId
		medias      []*catalog.MediaMeta
	}
	tests := []struct {
		name string
		args args
		want []Media
	}{
		{
			name: "it should return the tags of each media to the owner of the album",
			args: args{
				currentUser: usermodel.CurrentUser{UserId: "owner@example.com", Owner: &albumOwner},
				albumId:     albumId,
				medias:      []*catalog.MediaMeta{taggedMedia},
			},
			want: []Media{
				{Id: "media-1", Type: "IMAGE", Filename: "beach.jpg", Time: mediaTime, Source: "Canon EOS", Tags: []string{"people:luke", "place:tatooine"}, FavoritedBy: []string{}},
			},
		},
		{
			name: "it should NOT return the tags to a visitor who has no owner of their own",
			args: args{
				currentUser: usermodel.CurrentUser{UserId: "visitor@example.com"},
				albumId:     albumId,
				medias:      []*catalog.MediaMeta{taggedMedia},
			},
			want: []Media{
				{Id: "media-1", Type: "IMAGE", Filename: "beach.jpg", Time: mediaTime, Source: "Canon EOS", FavoritedBy: []string{}},
			},
		},
		{
			name: "it should NOT return the tags to a visitor who is the owner of other medias",
			args: args{
				currentUser: usermodel.CurrentUser{UserId: "other-owner@example.com", Owner: &visitorOwner},
				albumId:     albumId,
				medias:      []*catalog.MediaMeta{taggedMedia},
			},
			want: []Media{
				{Id: "media-1", Type: "IMAGE", Filename: "beach.jpg", Time: mediaTime, Source: "Canon EOS", FavoritedBy: []string{}},
			},
		},
		{
			name: "it should return an empty slice when the album has no media",
			args: args{
				currentUser: usermodel.CurrentUser{UserId: "owner@example.com", Owner: &albumOwner},
				albumId:     albumId,
				medias:      nil,
			},
			want: []Media{},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			assert.Equal(t, tt.want, convertMediasForREST(tt.args.currentUser, tt.args.albumId, tt.args.medias))
		})
	}
}

func TestSplitFavorites(t *testing.T) {
	tony := usermodel.UserId("tony@stark.com")
	natasha := usermodel.UserId("blackwidow@avenger.com")
	bruce := usermodel.UserId("hulk@avenger.com")

	type args struct {
		currentUserId usermodel.UserId
		favoritedBy   []usermodel.UserId
	}
	tests := []struct {
		name          string
		args          args
		wantFavorited bool
		wantOthers    []string
	}{
		{
			name:          "it should be neither favorited nor have other users when nobody liked the media",
			args:          args{currentUserId: tony, favoritedBy: nil},
			wantFavorited: false,
			wantOthers:    []string{},
		},
		{
			name:          "it should be favorited without other users when only the current user liked the media",
			args:          args{currentUserId: tony, favoritedBy: []usermodel.UserId{tony}},
			wantFavorited: true,
			wantOthers:    []string{},
		},
		{
			name:          "it should list the other users when the current user did not like the media",
			args:          args{currentUserId: tony, favoritedBy: []usermodel.UserId{natasha, bruce}},
			wantFavorited: false,
			wantOthers:    []string{"blackwidow@avenger.com", "hulk@avenger.com"},
		},
		{
			name:          "it should be favorited and list only the other users when the current user and others liked the media",
			args:          args{currentUserId: tony, favoritedBy: []usermodel.UserId{natasha, tony, bruce}},
			wantFavorited: true,
			wantOthers:    []string{"blackwidow@avenger.com", "hulk@avenger.com"},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			gotFavorited, gotOthers := splitFavorites(tt.args.currentUserId, tt.args.favoritedBy)

			assert.Equal(t, tt.wantFavorited, gotFavorited)
			assert.Equal(t, tt.wantOthers, gotOthers)
		})
	}
}
