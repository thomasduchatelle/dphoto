package catalogdynamo

import (
	"context"
	"slices"
	"strings"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/attributevalue"
	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/expression"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"
	"github.com/pkg/errors"
	log "github.com/sirupsen/logrus"
	"github.com/thomasduchatelle/dphoto/pkg/awssupport/appdynamodb"
	"github.com/thomasduchatelle/dphoto/pkg/awssupport/dynamoutils"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

const mediaByTagIndex = "MediaByTagIndex"

// Tags and favorites are both a String Set on the media's #METADATA row (the source of truth) and
// one sibling item per value feeding the MediaByTagIndex GSI. Both are written with the same
// version-guarded, non-transactional reconciliation, sharing a single IndexVersion counter per media:
// see docs/adr/0006-media-tag-writes-version-guarded-not-transactional.md.

// updatedMediaIndex is the projection of the #METADATA row returned by updateIndexedSet.
type updatedMediaIndex struct {
	IndexVersion int64
	DateTime     time.Time
	WasMember    bool `dynamodbav:"-"` // WasMember is true when the value was in the set before the update: the update changed the set only if it differs from the operation
}

// addToIndexedSet adds the member to the String Set setAttribute of the media's #METADATA row (see updateIndexedSet).
func (r *Repository) addToIndexedSet(ctx context.Context, owner ownermodel.Owner, mediaId catalog.MediaId, setAttribute, member string) (*updatedMediaIndex, error) {
	return r.updateIndexedSet(ctx, owner, mediaId, setAttribute, member, expression.Add(expression.Name(setAttribute), expression.Value(stringSet(member))))
}

// deleteFromIndexedSet removes the member from the String Set setAttribute of the media's #METADATA row (see updateIndexedSet).
func (r *Repository) deleteFromIndexedSet(ctx context.Context, owner ownermodel.Owner, mediaId catalog.MediaId, setAttribute, member string) (*updatedMediaIndex, error) {
	return r.updateIndexedSet(ctx, owner, mediaId, setAttribute, member, expression.Delete(expression.Name(setAttribute), expression.Value(stringSet(member))))
}

// updateIndexedSet applies a String Set update (ADD or DELETE) to the media's #METADATA row and
// atomically bumps its IndexVersion, returning the new version, the media date (used to sort the
// sibling in the index), and whether the member was in the set before the update. The update is
// guarded by attribute_exists(PK) so an absent (not owned) media is rejected as MediaNotFoundError
// rather than created.
func (r *Repository) updateIndexedSet(ctx context.Context, owner ownermodel.Owner, mediaId catalog.MediaId, setAttribute, member string, setUpdate expression.UpdateBuilder) (*updatedMediaIndex, error) {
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
		ReturnValues:              types.ReturnValueAllOld,
	})
	var conditionalCheckFailedException *types.ConditionalCheckFailedException
	if errors.As(err, &conditionalCheckFailedException) {
		return nil, errors.Wrapf(catalog.MediaNotFoundError, "cannot update media %s/%s", owner, mediaId)
	}
	if err != nil {
		return nil, errors.Wrapf(err, "failed to update media %s/%s", owner, mediaId)
	}

	previous := new(updatedMediaIndex)
	if err := attributevalue.UnmarshalMap(output.Attributes, previous); err != nil {
		return nil, errors.Wrapf(err, "failed to unmarshal the previous #METADATA of media %s/%s", owner, mediaId)
	}
	previousSet, _ := output.Attributes[setAttribute].(*types.AttributeValueMemberSS)

	return &updatedMediaIndex{
		IndexVersion: previous.IndexVersion + 1,
		DateTime:     previous.DateTime,
		WasMember:    previousSet != nil && slices.Contains(previousSet.Value, member),
	}, nil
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

// findIndexedMedias queries the MediaByTagIndex on one key (a tag of an owner, or the favorites of a user) in O(matches),
// then batch-reads the #METADATA rows of the medias, read from the table PK of the index items, to attach each media's
// metadata and the album it currently belongs to. Medias are returned newest first: the batch-read does not preserve
// the index order, so the result is sorted again once read.
//
// The version-guarded sibling reconciliation (see updateIndexedSet) keeps the index consistent with the #METADATA source
// of truth under concurrency, but a failure between the two writes can still leave an orphan sibling. A media for
// which isIndexed is false is such an orphan: it is dropped (the truth is what the customer sees) and logged as a WARN.
func (r *Repository) findIndexedMedias(ctx context.Context, indexPK string, isIndexed func(media *catalog.MediaMeta) bool) ([]*catalog.MediaWithAlbum, error) {
	expr, err := expression.NewBuilder().
		WithKeyCondition(expression.Key("MediaByTagPK").Equal(expression.Value(indexPK))).
		Build()
	if err != nil {
		return nil, err
	}

	stream := dynamoutils.NewQueryStream(ctx, r.client, []*dynamodb.QueryInput{{
		TableName:                 &r.table,
		IndexName:                 aws.String(mediaByTagIndex),
		ExpressionAttributeNames:  expr.Names(),
		ExpressionAttributeValues: expr.Values(),
		KeyConditionExpression:    expr.KeyCondition(),
		ScanIndexForward:          aws.Bool(false),
	}})

	var keys []map[string]types.AttributeValue
	for stream.HasNext() {
		var sibling appdynamodb.TablePk
		if err := attributevalue.UnmarshalMap(stream.Next(), &sibling); err != nil {
			return nil, errors.Wrapf(err, "failed to read the table key of a %s index item", indexPK)
		}
		key, err := attributevalue.MarshalMap(appdynamodb.TablePk{PK: sibling.PK, SK: "#METADATA"})
		if err != nil {
			return nil, errors.Wrapf(err, "failed to marshal the #METADATA key of %s", sibling.PK)
		}
		keys = append(keys, key)
	}
	if err := stream.Error(); err != nil {
		return nil, err
	}

	metadataStream := dynamoutils.NewGetStream(ctx, dynamoutils.NewGetBatchItem(r.client, r.table, ""), keys, dynamoutils.DynamoReadBatchSize)

	var medias []*catalog.MediaWithAlbum
	var drifted []catalog.MediaId
	for metadataStream.HasNext() {
		media, albumId, err := unmarshalMediaWithAlbum(metadataStream.Next())
		if err != nil {
			return nil, err
		}
		if !isIndexed(media) {
			drifted = append(drifted, media.Id)
			continue
		}
		medias = append(medias, &catalog.MediaWithAlbum{MediaMeta: *media, AlbumId: albumId})
	}
	if len(drifted) > 0 {
		log.WithField("MediaByTagPK", indexPK).Warnf("MediaByTagIndex drift: %d media(s) returned by the GSI are no longer indexed under this key and were dropped: %v", len(drifted), drifted)
	}

	sortNewestFirst(medias)
	return medias, metadataStream.Error()
}

// sortNewestFirst orders the medias by date DESC, then by id DESC: the reverse order of the
// MediaByTagSK (MEDIA#{datetime}#{id}).
func sortNewestFirst(medias []*catalog.MediaWithAlbum) {
	slices.SortFunc(medias, func(a, b *catalog.MediaWithAlbum) int {
		if byDate := b.Details.DateTime.Compare(a.Details.DateTime); byDate != 0 {
			return byDate
		}
		return strings.Compare(string(b.Id), string(a.Id))
	})
}

// unmarshalMediaWithAlbum reads a media's #METADATA row, returning its metadata (tags included)
// and the album it belongs to, resolved from the AlbumIndexPK.
func unmarshalMediaWithAlbum(item map[string]types.AttributeValue) (*catalog.MediaMeta, catalog.AlbumId, error) {
	media, err := unmarshalMediaMetaData(item)
	if err != nil {
		return nil, catalog.AlbumId{}, err
	}

	albumId := catalog.AlbumId{}
	if value, ok := item["AlbumIndexPK"].(*types.AttributeValueMemberS); ok {
		if owner, folderName, found := strings.Cut(value.Value, "#"); found {
			albumId = catalog.AlbumId{Owner: ownermodel.Owner(owner), FolderName: catalog.NewFolderName(folderName)}
		}
	}
	return media, albumId, nil
}
