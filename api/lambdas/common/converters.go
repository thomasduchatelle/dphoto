package common

import (
	"strings"
	"time"

	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

type Media struct {
	Id          string    `json:"id"`             // Id is an encoded version of the business id of the media
	Type        string    `json:"type"`           // Type is PHOTO or VIDEO
	Filename    string    `json:"filename"`       // Filename is user-friendly and have the right extension
	Time        time.Time `json:"time"`           // Time is the datetime at which the media has been taken
	Source      string    `json:"source"`         // Source is the camera that capture the media, taken from the file metadata
	Owned       bool      `json:"owned"`          // Owned is true when the current user is the owner of the media, and can tag it
	Tags        []string  `json:"tags,omitempty"` // Tags are only returned to the owner of the media (ADR-0007)
	Favorited   bool      `json:"favorited"`      // Favorited is true when the current user liked the media
	FavoritedBy []string  `json:"favoritedBy"`    // FavoritedBy are the ids of the other users who liked the media
}

func ConvertFolderNameForREST(folderName catalog.FolderName) string {
	return strings.TrimPrefix(folderName.String(), "/")
}

// ConvertMediaForREST converts a media owned by 'owner' for the current user: the tags are private to the owner of the media until they can be shared (ADR-0007).
func ConvertMediaForREST(currentUser usermodel.CurrentUser, owner ownermodel.Owner, media catalog.MediaMeta) Media {
	favorited, favoritedByOthers := splitFavorites(currentUser.UserId, media.FavoritedBy)
	converted := Media{
		Id:          string(media.Id),
		Type:        string(media.Type),
		Filename:    media.Filename,
		Time:        media.Details.DateTime,
		Source:      strings.Join([]string{media.Details.Make, media.Details.Model}, " "),
		Favorited:   favorited,
		FavoritedBy: favoritedByOthers,
	}
	if currentUser.Owner != nil && *currentUser.Owner == owner {
		converted.Owned = true
		converted.Tags = tagStrings(media.Tags)
	}
	return converted
}

func splitFavorites(currentUserId usermodel.UserId, favoritedBy []usermodel.UserId) (favorited bool, others []string) {
	others = make([]string, 0, len(favoritedBy))
	for _, userId := range favoritedBy {
		if userId == currentUserId {
			favorited = true
		} else {
			others = append(others, userId.Value())
		}
	}
	return favorited, others
}

func tagStrings(tags []catalog.Tag) []string {
	result := make([]string, 0, len(tags))
	for _, tag := range tags {
		result = append(result, tag.String())
	}
	return result
}
