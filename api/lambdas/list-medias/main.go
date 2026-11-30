package main

import (
	"context"

	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	log "github.com/sirupsen/logrus"
	"github.com/thomasduchatelle/dphoto/api/lambdas/common"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/pkgfactory"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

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

func convertMediasForREST(currentUser usermodel.CurrentUser, albumId catalog.AlbumId, medias []*catalog.MediaMeta) []common.Media {
	resp := make([]common.Media, len(medias))
	for i, media := range medias {
		resp[i] = common.ConvertMediaForREST(currentUser, albumId.Owner, *media)
	}
	return resp
}

func main() {
	common.BootstrapCatalogDomain()

	lambda.Start(Handler)
}
