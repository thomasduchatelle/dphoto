package catalogdynamo

import (
	"context"
	"time"

	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/attributevalue"
	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/expression"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"
	"github.com/pkg/errors"
	"github.com/thomasduchatelle/dphoto/pkg/awssupport/appdynamodb"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

// Tags and favorites are both a String Set on the media's #METADATA row (the source of truth) and
// one sibling item per value feeding the MediaByTagIndex GSI. Both are written with the same
// version-guarded, non-transactional reconciliation, sharing a single IndexVersion counter per media:
// see docs/adr/0006-media-tag-writes-version-guarded-not-transactional.md.

// updatedMediaIndex is the projection of the #METADATA row returned by updateIndexedSet.
type updatedMediaIndex struct {
	IndexVersion int64
	DateTime     time.Time
}

// updateIndexedSet applies a String Set update (ADD or DELETE) to the media's #METADATA row and
// atomically bumps its IndexVersion, returning the new version and the media date (used to sort the
// sibling in the index). The update is guarded by attribute_exists(PK) so an absent (not owned) media
// is rejected as MediaNotFoundError rather than created.
func (r *Repository) updateIndexedSet(ctx context.Context, owner ownermodel.Owner, mediaId catalog.MediaId, setUpdate expression.UpdateBuilder) (*updatedMediaIndex, error) {
	key, err := attributevalue.MarshalMap(MediaPrimaryKey(owner, mediaId))
	if err != nil {
		return nil, errors.Wrapf(err, "failed to marshal media key %s/%s", owner, mediaId)
	}

	update := setUpdate.Add(expression.Name("IndexVersion"), expression.Value(1))
	expr, err := expression.NewBuilder().
		WithUpdate(update).
		WithCondition(expression.Name("PK").AttributeExists()).
		Build()
	if err != nil {
		return nil, err
	}

	output, err := r.client.UpdateItem(ctx, &dynamodb.UpdateItemInput{
		TableName:                 &r.table,
		Key:                       key,
		UpdateExpression:          expr.Update(),
		ConditionExpression:       expr.Condition(),
		ExpressionAttributeNames:  expr.Names(),
		ExpressionAttributeValues: expr.Values(),
		ReturnValues:              types.ReturnValueAllNew,
	})
	var conditionalCheckFailedException *types.ConditionalCheckFailedException
	if errors.As(err, &conditionalCheckFailedException) {
		return nil, errors.Wrapf(catalog.MediaNotFoundError, "cannot update media %s/%s", owner, mediaId)
	}
	if err != nil {
		return nil, errors.Wrapf(err, "failed to update media %s/%s", owner, mediaId)
	}

	updated := new(updatedMediaIndex)
	if err := attributevalue.UnmarshalMap(output.Attributes, updated); err != nil {
		return nil, errors.Wrapf(err, "failed to unmarshal the updated #METADATA of media %s/%s", owner, mediaId)
	}
	if updated.IndexVersion == 0 {
		return nil, errors.Errorf("UpdateItem did not return the new IndexVersion of media %s/%s", owner, mediaId)
	}
	return updated, nil
}

// putIndexSibling writes the derived index item stamped with the given version. It only overwrites a
// sibling stamped with an older version, so a stale add cannot resurrect a sibling that a later remove
// deleted. Losing the version race is a no-op success.
func (r *Repository) putIndexSibling(ctx context.Context, item map[string]types.AttributeValue, version int64) error {
	cond, err := newerIndexVersionCondition(version)
	if err != nil {
		return err
	}

	_, err = r.client.PutItem(ctx, &dynamodb.PutItemInput{
		Item:                      item,
		TableName:                 &r.table,
		ConditionExpression:       cond.Condition(),
		ExpressionAttributeNames:  cond.Names(),
		ExpressionAttributeValues: cond.Values(),
	})
	var conditionalCheckFailedException *types.ConditionalCheckFailedException
	if errors.As(err, &conditionalCheckFailedException) {
		return nil
	}
	return err
}

// deleteIndexSibling removes the derived index item, but only if no later add has claimed it with a
// higher version. Losing the version race is a no-op success, and deleting an absent sibling succeeds.
func (r *Repository) deleteIndexSibling(ctx context.Context, siblingKey appdynamodb.TablePk, version int64) error {
	key, err := attributevalue.MarshalMap(siblingKey)
	if err != nil {
		return errors.Wrapf(err, "failed to marshal key %+v", siblingKey)
	}

	cond, err := newerIndexVersionCondition(version)
	if err != nil {
		return err
	}

	_, err = r.client.DeleteItem(ctx, &dynamodb.DeleteItemInput{
		Key:                       key,
		TableName:                 &r.table,
		ConditionExpression:       cond.Condition(),
		ExpressionAttributeNames:  cond.Names(),
		ExpressionAttributeValues: cond.Values(),
	})
	var conditionalCheckFailedException *types.ConditionalCheckFailedException
	if errors.As(err, &conditionalCheckFailedException) {
		return nil
	}
	return err
}

func newerIndexVersionCondition(version int64) (expression.Expression, error) {
	return expression.NewBuilder().
		WithCondition(expression.Or(
			expression.Name("IndexVersion").AttributeNotExists(),
			expression.Name("IndexVersion").LessThan(expression.Value(version)),
		)).
		Build()
}

func stringSet(value string) *types.AttributeValueMemberSS {
	return &types.AttributeValueMemberSS{Value: []string{value}}
}
