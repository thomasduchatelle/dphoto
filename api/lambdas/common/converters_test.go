package common

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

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
			gotFavorited, gotOthers := SplitFavorites(tt.args.currentUserId, tt.args.favoritedBy)

			assert.Equal(t, tt.wantFavorited, gotFavorited)
			assert.Equal(t, tt.wantOthers, gotOthers)
		})
	}
}
