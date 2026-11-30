package common

import (
	"strings"

	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

func ConvertFolderNameForREST(folderName catalog.FolderName) string {
	return strings.TrimPrefix(folderName.String(), "/")
}

// SplitFavorites tells if the current user liked the media, and lists the other users who liked it.
func SplitFavorites(currentUserId usermodel.UserId, favoritedBy []usermodel.UserId) (favorited bool, others []string) {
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
