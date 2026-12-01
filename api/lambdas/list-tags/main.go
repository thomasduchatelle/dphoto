package main

import (
	"context"

	"github.com/aws/aws-lambda-go/events"
	"github.com/aws/aws-lambda-go/lambda"
	"github.com/thomasduchatelle/dphoto/api/lambdas/common"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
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

	_, err := common.GetCurrentUserFromContext(&request)
	if err != nil {
		return common.UnauthorizedResponse(err.Error())
	}

	// Note: owner-only permission check is already done by the Lambda Authorizer

	argParser := common.NewArgParser(&request)
	owner := ownermodel.Owner(argParser.ReadPathParameterString("owner"))
	if argParser.HasViolations() {
		return argParser.BadRequest()
	}

	tags, err := pkgfactory.TagServiceCase(ctx).ListTags(ctx, owner)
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
