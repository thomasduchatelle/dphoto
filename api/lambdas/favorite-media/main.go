package main

import (
	"context"
	"fmt"

	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/pkg/errors"
	"github.com/thomasduchatelle/dphoto/api/lambdas/common"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/pkgfactory"
)

func Handler(request events.APIGatewayV2HTTPRequest) (common.Response, error) {
	ctx := context.Background()

	currentUser, err := common.GetCurrentUserFromContext(&request)
	if err != nil {
		return common.UnauthorizedResponse(err.Error())
	}

	// Note: IsAuthorisedToViewMedia permission check is already done by the Lambda Authorizer

	argParser := common.NewArgParser(&request)
	owner := ownermodel.Owner(argParser.ReadPathParameterString("owner"))
	mediaId := catalog.MediaId(argParser.ReadPathParameterString("mediaId"))
	if argParser.HasViolations() {
		return argParser.BadRequest()
	}

	method := request.RequestContext.HTTP.Method
	switch method {
	case "PUT":
		err = pkgfactory.FavoriteServiceCase(ctx).AddFavorite(ctx, owner, mediaId, currentUser.UserId)
		if errors.Is(err, catalog.MediaNotFoundError) {
			return common.NotFound(fmt.Sprintf("media %s/%s hasn't been found", owner, mediaId))
		} else if err != nil {
			return common.InternalError(err)
		}

	case "DELETE":
		err = pkgfactory.FavoriteServiceCase(ctx).RemoveFavorite(ctx, owner, mediaId, currentUser.UserId)
		if err != nil {
			return common.InternalError(err)
		}

	default:
		return common.BadRequest(fmt.Sprintf("%s method is not supported", method))
	}

	return common.NoContent()
}

func main() {
	common.BootstrapCatalogDomain()

	lambda.Start(Handler)
}
