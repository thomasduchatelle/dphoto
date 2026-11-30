package catalogdynamo

import (
	"context"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/attributevalue"
	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/expression"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"
	"github.com/pkg/errors"
	log "github.com/sirupsen/logrus"
	"github.com/thomasduchatelle/dphoto/pkg/awssupport/dynamoutils"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

// The tag registry counts, for each tag of an owner, the medias carrying it. It is only moved by the add or remove that
// changed a #METADATA Tags set: the atomic counter makes concurrent changes commute, and the item is deleted only when
// the count is exactly zero. See docs/adr/0009-distinct-tags-listed-from-a-counted-registry.md.

// FindTags returns the distinct tags carried by at least one media of the owner, ordered by name (grouped by namespace).
func (r *Repository) FindTags(ctx context.Context, owner ownermodel.Owner) ([]catalog.Tag, error) {
	expr, err := expression.NewBuilder().
		WithKeyCondition(expression.Key("PK").Equal(expression.Value(TagRegistryPK(owner)))).
		WithFilter(expression.Name("MediaCount").GreaterThan(expression.Value(0))).
		Build()
	if err != nil {
		return nil, err
	}

	stream := dynamoutils.NewQueryStream(ctx, r.client, []*dynamodb.QueryInput{{
		TableName:                 &r.table,
		KeyConditionExpression:    expr.KeyCondition(),
		FilterExpression:          expr.Filter(),
		ExpressionAttributeNames:  expr.Names(),
		ExpressionAttributeValues: expr.Values(),
	}})

	var tags []catalog.Tag
	for stream.HasNext() {
		var record TagRegistryRecord
		if err := attributevalue.UnmarshalMap(stream.Next(), &record); err != nil {
			return nil, errors.Wrapf(err, "failed to unmarshal a tag of the registry of %s", owner)
		}

		tag, err := catalog.NewTag(record.Tag)
		if err != nil {
			log.WithField("Owner", owner).WithError(err).Warnf("registered tag %q is ignored", record.Tag)
			continue
		}
		tags = append(tags, tag)
	}
	return tags, stream.Error()
}

// countTaggedMedias moves the count of medias carrying the tag by delta, and deletes the registry item of the tag when
// the count reaches zero.
func (r *Repository) countTaggedMedias(ctx context.Context, owner ownermodel.Owner, tag catalog.Tag, delta int64) error {
	key, err := attributevalue.MarshalMap(TagRegistryPrimaryKey(owner, tag))
	if err != nil {
		return errors.Wrapf(err, "failed to marshal the registry key of tag %s of %s", tag, owner)
	}

	expr, err := expression.NewBuilder().
		WithUpdate(expression.
			Set(expression.Name("Tag"), expression.Value(tag.String())).
			Add(expression.Name("MediaCount"), expression.Value(delta))).
		Build()
	if err != nil {
		return err
	}

	output, err := r.client.UpdateItem(ctx, &dynamodb.UpdateItemInput{
		TableName:                 &r.table,
		Key:                       key,
		UpdateExpression:          expr.Update(),
		ExpressionAttributeNames:  expr.Names(),
		ExpressionAttributeValues: expr.Values(),
		ReturnValues:              types.ReturnValueUpdatedNew,
	})
	if err != nil {
		return errors.Wrapf(err, "failed to count the medias carrying tag %s of %s", tag, owner)
	}

	var updated TagRegistryRecord
	if err := attributevalue.UnmarshalMap(output.Attributes, &updated); err != nil {
		return errors.Wrapf(err, "failed to unmarshal the registry of tag %s of %s", tag, owner)
	}
	if updated.MediaCount != 0 {
		return nil
	}

	return r.deleteUnusedTag(ctx, key, owner, tag)
}

// deleteUnusedTag deletes the registry item of the tag only if its count is still zero: a concurrent add that counted
// a media in the meantime keeps it.
func (r *Repository) deleteUnusedTag(ctx context.Context, key map[string]types.AttributeValue, owner ownermodel.Owner, tag catalog.Tag) error {
	cond, err := expression.NewBuilder().
		WithCondition(expression.Name("MediaCount").Equal(expression.Value(0))).
		Build()
	if err != nil {
		return err
	}

	_, err = r.client.DeleteItem(ctx, &dynamodb.DeleteItemInput{
		TableName:                 aws.String(r.table),
		Key:                       key,
		ConditionExpression:       cond.Condition(),
		ExpressionAttributeNames:  cond.Names(),
		ExpressionAttributeValues: cond.Values(),
	})
	var conditionalCheckFailedException *types.ConditionalCheckFailedException
	if errors.As(err, &conditionalCheckFailedException) {
		return nil
	}
	return errors.Wrapf(err, "failed to delete the unused tag %s of %s", tag, owner)
}
