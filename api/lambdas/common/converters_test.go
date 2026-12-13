package common

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

var (
	tonyOwner     = ownermodel.Owner("tony@stark.com")
	natashaOwner  = ownermodel.Owner("blackwidow@avenger.com")
	tony          = usermodel.CurrentUser{UserId: "tony@stark.com", Owner: &tonyOwner}
	natasha       = usermodel.CurrentUser{UserId: "blackwidow@avenger.com", Owner: &natashaOwner}
	pepper        = usermodel.CurrentUser{UserId: "pepper@stark.com"}
	mediaTime     = time.Date(2024, 7, 14, 10, 0, 0, 0, time.UTC)
	mediaOfTony   = catalog.MediaMeta{Id: "media-1", Type: catalog.MediaTypeImage, Filename: "beach.jpg", Details: catalog.MediaDetails{DateTime: mediaTime, Make: "Canon", Model: "EOS"}}
	peopleLukeTag = mustTag("people:luke")
)

func mustTag(raw string) catalog.Tag {
	tag, err := catalog.NewTag(raw)
	if err != nil {
		panic(err)
	}
	return tag
}

func withTagsAndLikes(media catalog.MediaMeta, tags []catalog.Tag, favoritedBy ...usermodel.UserId) catalog.MediaMeta {
	media.Tags = tags
	media.FavoritedBy = favoritedBy
	return media
}

func TestConvertMediaForREST(t *testing.T) {
	type args struct {
		currentUser usermodel.CurrentUser
		owner       ownermodel.Owner
		media       catalog.MediaMeta
	}
	tests := []struct {
		name string
		args args
		want Media
	}{
		{
			name: "it should flag the media as owned, with its tags, for the owner of the media",
			args: args{currentUser: tony, owner: tonyOwner, media: withTagsAndLikes(mediaOfTony, []catalog.Tag{peopleLukeTag})},
			want: Media{Id: "media-1", Type: "IMAGE", Filename: "beach.jpg", Time: mediaTime, Source: "Canon EOS", Owned: true, Tags: []string{"people:luke"}, FavoritedBy: []string{}},
		},
		{
			name: "it should NOT return the tags to a visitor who has no owner of their own",
			args: args{currentUser: pepper, owner: tonyOwner, media: withTagsAndLikes(mediaOfTony, []catalog.Tag{peopleLukeTag})},
			want: Media{Id: "media-1", Type: "IMAGE", Filename: "beach.jpg", Time: mediaTime, Source: "Canon EOS", FavoritedBy: []string{}},
		},
		{
			name: "it should NOT return the tags to a visitor who is the owner of other medias",
			args: args{currentUser: natasha, owner: tonyOwner, media: withTagsAndLikes(mediaOfTony, []catalog.Tag{peopleLukeTag})},
			want: Media{Id: "media-1", Type: "IMAGE", Filename: "beach.jpg", Time: mediaTime, Source: "Canon EOS", FavoritedBy: []string{}},
		},
		{
			name: "it should list the users who liked the media when the current user did not",
			args: args{currentUser: tony, owner: tonyOwner, media: withTagsAndLikes(mediaOfTony, nil, natasha.UserId, pepper.UserId)},
			want: Media{Id: "media-1", Type: "IMAGE", Filename: "beach.jpg", Time: mediaTime, Source: "Canon EOS", Owned: true, Tags: []string{}, FavoritedBy: []string{"blackwidow@avenger.com", "pepper@stark.com"}},
		},
		{
			name: "it should flag the media as favorited and only list the other users when the current user liked it",
			args: args{currentUser: pepper, owner: tonyOwner, media: withTagsAndLikes(mediaOfTony, nil, natasha.UserId, pepper.UserId)},
			want: Media{Id: "media-1", Type: "IMAGE", Filename: "beach.jpg", Time: mediaTime, Source: "Canon EOS", Favorited: true, FavoritedBy: []string{"blackwidow@avenger.com"}},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			assert.Equal(t, tt.want, ConvertMediaForREST(tt.args.currentUser, tt.args.owner, tt.args.media))
		})
	}
}
