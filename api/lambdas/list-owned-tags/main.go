package main

import (
	"context"

	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/thomasduchatelle/dphoto/api/lambdas/common"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/pkgfactory"
)

type TagDTO struct {
	Name string `json:"name"`
}

type TagsDTO struct {
	Tags []TagDTO `json:"tags"`
}

func Handler(request events.APIGatewayV2HTTPRequest) (common.Response, error) {
	ctx := context.Background()

	currentUser, err := common.GetCurrentUserFromContext(&request)
	if err != nil {
		return common.UnauthorizedResponse(err.Error())
	}

	if currentUser.Owner == nil {
		return common.Ok(convertTagsForREST(nil))
	}

	tags, err := pkgfactory.TagServiceCase(ctx).ListTags(ctx, *currentUser.Owner)
	if err != nil {
		return common.InternalError(err)
	}

	return common.Ok(convertTagsForREST(tags))
}

func convertTagsForREST(tags []catalog.Tag) TagsDTO {
	dto := TagsDTO{Tags: make([]TagDTO, len(tags))}
	for i, tag := range tags {
		dto.Tags[i] = TagDTO{Name: tag.String()}
	}
	return dto
}

func main() {
	common.BootstrapCatalogDomain()

	lambda.Start(Handler)
}
