package main

import (
	"context"
	"strings"
	"time"

	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	log "github.com/sirupsen/logrus"
	"github.com/thomasduchatelle/dphoto/api/lambdas/common"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/pkgfactory"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

type Media struct {
	Id          string    `json:"id"`             // Id is an encoded version of the business id of the media
	Type        string    `json:"type"`           // Type is PHOTO or VIDEO
	Filename    string    `json:"filename"`       // Filename is user-friendly and have the right extension
	Time        time.Time `json:"time"`           // Time is the datetime at which the media has been taken
	Source      string    `json:"source"`         // Source is the camera that capture the media, taken from the file metadata
	Tags        []string  `json:"tags,omitempty"` // Tags are the normalised tag strings attached to the media, only returned to the owner (ADR-0007)
	Favorited   bool      `json:"favorited"`      // Favorited is true when the current user liked the media
	FavoritedBy []string  `json:"favoritedBy"`    // FavoritedBy are the ids of the other users who liked the media
}

func Handler(request events.APIGatewayV2HTTPRequest) (common.Response, error) {
	ctx := context.Background()
	owner := request.PathParameters["owner"]
	folderName := request.PathParameters["folderName"]

	albumId := catalog.NewAlbumIdFromStrings(owner, folderName)

	// Extract user from authorizer context (already authenticated and authorized by Lambda Authorizer)
	currentUser, err := common.GetCurrentUserFromContext(&request)
	if err != nil {
		return common.UnauthorizedResponse(err.Error())
	}

	// Note: IsAuthorisedToListMedias permission check is already done by the Lambda Authorizer

	log.Infof("list medias for album %s/%s", owner, folderName)

	medias, err := pkgfactory.CatalogMediaQueries(ctx).ListMedias(ctx, albumId)
	if err != nil {
		return common.InternalError(err)
	}

	return common.Ok(convertMediasForREST(currentUser, albumId, medias))
}

func convertMediasForREST(currentUser usermodel.CurrentUser, albumId catalog.AlbumId, medias []*catalog.MediaMeta) []Media {
	isOwner := currentUser.Owner != nil && *currentUser.Owner == albumId.Owner

	resp := make([]Media, len(medias))
	for i, media := range medias {
		favorited, favoritedByOthers := splitFavorites(currentUser.UserId, media.FavoritedBy)
		resp[i] = Media{
			Id:          string(media.Id),
			Type:        string(media.Type),
			Filename:    media.Filename,
			Time:        media.Details.DateTime,
			Source:      strings.Join([]string{media.Details.Make, media.Details.Model}, " "),
			Favorited:   favorited,
			FavoritedBy: favoritedByOthers,
		}
		if isOwner {
			resp[i].Tags = tagStrings(media.Tags)
		}
	}

	return resp
}

func tagStrings(tags []catalog.Tag) []string {
	result := make([]string, 0, len(tags))
	for _, tag := range tags {
		result = append(result, tag.String())
	}
	return result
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

func main() {
	common.BootstrapCatalogDomain()

	lambda.Start(Handler)
}
