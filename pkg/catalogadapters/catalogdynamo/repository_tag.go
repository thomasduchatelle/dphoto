package catalogdynamo

import (
	"context"
	"slices"
	"strings"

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

const mediaByTagIndex = "MediaByTagIndex"

// AddTag attaches the tag to the owner's media: the tag is added to the #METADATA Tags String Set,
// then the TAG# sibling is written with the version minted by that update. It is idempotent and
// owner-only (MediaNotFoundError on a media the owner does not have).
func (r *Repository) AddTag(ctx context.Context, owner ownermodel.Owner, mediaId catalog.MediaId, tag catalog.Tag) error {
	updated, err := r.updateIndexedSet(ctx, owner, mediaId, expression.Add(expression.Name("Tags"), expression.Value(stringSet(tag.String()))))
	if err != nil {
		return err
	}

	item, err := marshalTag(owner, mediaId, updated.DateTime, tag, updated.IndexVersion)
	if err != nil {
		return errors.Wrapf(err, "failed to marshal tag %s for media %s/%s", tag, owner, mediaId)
	}
	return errors.Wrapf(r.putIndexSibling(ctx, item, updated.IndexVersion), "failed to add tag %s to media %s/%s", tag, owner, mediaId)
}

// RemoveTag detaches the tag from the owner's media: the tag is removed from the #METADATA Tags
// String Set, then the TAG# sibling is deleted unless a later AddTag claimed it. It is idempotent
// (removing an absent tag, or a tag of a media that does not exist, succeeds).
func (r *Repository) RemoveTag(ctx context.Context, owner ownermodel.Owner, mediaId catalog.MediaId, tag catalog.Tag) error {
	updated, err := r.updateIndexedSet(ctx, owner, mediaId, expression.Delete(expression.Name("Tags"), expression.Value(stringSet(tag.String()))))
	if errors.Is(err, catalog.MediaNotFoundError) {
		return nil
	}
	if err != nil {
		return err
	}

	return errors.Wrapf(r.deleteIndexSibling(ctx, TagPrimaryKey(owner, mediaId, tag), updated.IndexVersion), "failed to remove tag %s from media %s/%s", tag, owner, mediaId)
}

// FindMediasByTag queries the MediaByTagIndex to list the medias carrying the tag in
// O(matches), then batch-reads their #METADATA rows to attach each media's metadata, its full
// tag set, and the album it belongs to, so each returned media is ready for the Tags page.
// Medias are returned newest first ; the batch-read does not preserve the index order, so the
// result is sorted again once read.
//
// The version-guarded sibling reconciliation (see updateIndexedSet) keeps the index consistent
// with the #METADATA Tags source of truth under concurrency, but a failure between the two
// writes can still leave an orphan sibling. Such a GSI hit whose #METADATA no longer carries the
// tag is dropped here (the truth is what the customer sees) and logged as a WARN to surface it.
// Siblings written before the MediaByTagSK carried the media date (MEDIA#{id}) cannot be read
// and are dropped with a WARN as well: re-tagging the media rewrites them.
func (r *Repository) FindMediasByTag(ctx context.Context, owner ownermodel.Owner, tag catalog.Tag) ([]*catalog.MediaWithAlbum, error) {
	expr, err := expression.NewBuilder().
		WithKeyCondition(expression.Key("MediaByTagPK").Equal(expression.Value(MediaByTagIndexedKeyPK(owner, tag)))).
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
	var unreadable []string
	for stream.HasNext() {
		mediaId, err := unmarshalTagMediaId(stream.Next())
		if err != nil {
			unreadable = append(unreadable, err.Error())
			continue
		}
		key, err := attributevalue.MarshalMap(MediaPrimaryKey(owner, mediaId))
		if err != nil {
			return nil, errors.Wrapf(err, "failed to marshal media key %s/%s", owner, mediaId)
		}
		keys = append(keys, key)
	}
	if err := stream.Error(); err != nil {
		return nil, err
	}
	if len(unreadable) > 0 {
		log.WithField("Owner", owner).Warnf("medias-by-tag index has %d unreadable item(s) for tag %s, they were dropped (re-tag the medias to rewrite them): %v", len(unreadable), tag, unreadable)
	}

	metadataStream := dynamoutils.NewGetStream(ctx, dynamoutils.NewGetBatchItem(r.client, r.table, ""), keys, dynamoutils.DynamoReadBatchSize)

	var medias []*catalog.MediaWithAlbum
	var drifted []catalog.MediaId
	for metadataStream.HasNext() {
		media, albumId, err := unmarshalMediaWithAlbum(metadataStream.Next())
		if err != nil {
			return nil, err
		}
		if !containsTag(media.Tags, tag) {
			drifted = append(drifted, media.Id)
			continue
		}
		medias = append(medias, &catalog.MediaWithAlbum{MediaMeta: *media, AlbumId: albumId})
	}
	if len(drifted) > 0 {
		log.WithField("Owner", owner).Warnf("medias-by-tag index drift for tag %s: %d media(s) returned by the GSI no longer carry the tag and were dropped: %v", tag, len(drifted), drifted)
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

func containsTag(tags []catalog.Tag, tag catalog.Tag) bool {
	for _, t := range tags {
		if t.String() == tag.String() {
			return true
		}
	}
	return false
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
