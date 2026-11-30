package main

import (
	"context"
	"strings"

	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/pkg/errors"
	log "github.com/sirupsen/logrus"
	"github.com/thomasduchatelle/dphoto/api/lambdas/common"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/pkgfactory"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

// favoriteSearchTag is the reserved tag to search the medias liked by the current user (ADR-0007).
const favoriteSearchTag = "favorite"

var singleTagOnlyError = errors.New("'tags' must be a single tag: 'favorite' or 'namespace:value'")

type AlbumId struct {
	Owner      string `json:"owner"`
	FolderName string `json:"folderName"`
}

type Media struct {
	common.Media
	AlbumId AlbumId `json:"albumId"`
}

type searchRequest struct {
	favorite bool
	tag      catalog.Tag
	owner    *ownermodel.Owner
}

func Handler(request events.APIGatewayV2HTTPRequest) (common.Response, error) {
	ctx := context.Background()

	currentUser, err := common.GetCurrentUserFromContext(&request)
	if err != nil {
		return common.UnauthorizedResponse(err.Error())
	}

	search, err := parseSearchRequest(request.QueryStringParameters)
	if err != nil {
		return common.BadRequest(map[string]string{"error": err.Error()})
	}

	log.Infof("search medias for %s with %+v", currentUser.UserId, request.QueryStringParameters)

	var medias []*catalog.MediaWithAlbum
	if search.favorite {
		medias, err = pkgfactory.AclSearchMediasCase(ctx).ListFavoriteMedias(ctx, currentUser, search.owner)
	} else {
		medias, err = pkgfactory.AclSearchMediasCase(ctx).ListMediasByTag(ctx, currentUser, search.tag, search.owner)
	}
	if err != nil {
		return common.InternalError(err)
	}

	return common.Ok(convertMediasForREST(currentUser, medias))
}

func parseSearchRequest(query map[string]string) (searchRequest, error) {
	rawTag := query["tags"]
	if rawTag == "" || strings.Contains(rawTag, ",") {
		return searchRequest{}, singleTagOnlyError
	}

	var search searchRequest
	if owner := query["owner"]; owner != "" {
		search.owner = (*ownermodel.Owner)(&owner)
	}

	if rawTag == favoriteSearchTag {
		search.favorite = true
		return search, nil
	}

	tag, err := catalog.NewTag(rawTag)
	if err != nil {
		return searchRequest{}, err
	}
	search.tag = tag
	return search, nil
}

func convertMediasForREST(currentUser usermodel.CurrentUser, medias []*catalog.MediaWithAlbum) []Media {
	resp := make([]Media, len(medias))
	for i, media := range medias {
		resp[i] = Media{
			Media: common.ConvertMediaForREST(currentUser, media.AlbumId.Owner, media.MediaMeta),
			AlbumId: AlbumId{
				Owner:      media.AlbumId.Owner.String(),
				FolderName: media.AlbumId.FolderName.String(),
			},
		}
	}
	return resp
}

func main() {
	common.BootstrapCatalogDomain()

	lambda.Start(Handler)
}
