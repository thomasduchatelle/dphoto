package catalogdynamo

import (
	"context"
	"slices"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/attributevalue"
	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/expression"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/pkg/errors"
	log "github.com/sirupsen/logrus"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

const (
	tagsByOwnerIndex    = "TagsByOwnerIndex"
	tagsByOwnerPageSize = 100
)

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

// FindTags returns the distinct tags carried by the medias of the owner, ordered by name (grouped by namespace), read
// from the TagsByOwnerIndex.
func (r *Repository) FindTags(ctx context.Context, owner ownermodel.Owner) ([]catalog.Tag, error) {
	return r.findTags(ctx, owner, tagsByOwnerPageSize)
}

// findTags reads the TagsByOwnerIndex, which holds one entry per (media, tag), page by page: each page starts after the
// last tag read, skipping the other medias carrying it. The cost grows with the number of distinct tags, not with the
// number of tagged medias (see docs/adr/0009-distinct-tags-listed-from-an-owner-keyed-index.md).
func (r *Repository) findTags(ctx context.Context, owner ownermodel.Owner, pageSize int32) ([]catalog.Tag, error) {
	var tags []catalog.Tag
	lastTag := ""
	for {
		keyCondition := expression.Key("TagsByOwnerPK").Equal(expression.Value(owner.Value()))
		if lastTag != "" {
			keyCondition = keyCondition.And(expression.Key("TagsByOwnerSK").GreaterThan(expression.Value(lastTag)))
		}
		expr, err := expression.NewBuilder().WithKeyCondition(keyCondition).Build()
		if err != nil {
			return nil, err
		}

		output, err := r.client.Query(ctx, &dynamodb.QueryInput{
			TableName:                 &r.table,
			IndexName:                 aws.String(tagsByOwnerIndex),
			KeyConditionExpression:    expr.KeyCondition(),
			ExpressionAttributeNames:  expr.Names(),
			ExpressionAttributeValues: expr.Values(),
			Limit:                     aws.Int32(pageSize),
		})
		if err != nil {
			return nil, errors.Wrapf(err, "failed to list the tags of %s", owner)
		}

		for _, item := range output.Items {
			var key TagsByOwnerKey
			if err := attributevalue.UnmarshalMap(item, &key); err != nil {
				return nil, errors.Wrapf(err, "failed to read a tag of %s", owner)
			}
			if key.TagsByOwnerSK == lastTag {
				continue
			}
			lastTag = key.TagsByOwnerSK

			tag, err := catalog.NewTag(key.TagsByOwnerSK)
			if err != nil {
				log.WithField("Owner", owner).WithError(err).Warnf("indexed tag %q is ignored", key.TagsByOwnerSK)
				continue
			}
			tags = append(tags, tag)
		}

		if len(output.LastEvaluatedKey) == 0 {
			return tags, nil
		}
	}
}

// FindMediasIndexedByTag returns the medias of the owner indexed under the tag, newest first, including the ones whose
// #METADATA no longer carries it: index items left behind by an interrupted removal (see ADR-0006).
func (r *Repository) FindMediasIndexedByTag(ctx context.Context, owner ownermodel.Owner, tag catalog.Tag) ([]*catalog.MediaWithAlbum, error) {
	return r.findIndexedMedias(ctx, MediaByTagIndexedKeyPK(owner, tag), func(media *catalog.MediaMeta) bool {
		return true
	})
}

// FindMediasByTag returns the medias of the owner carrying the tag, newest first, read from the MediaByTagIndex.
func (r *Repository) FindMediasByTag(ctx context.Context, owner ownermodel.Owner, tag catalog.Tag) ([]*catalog.MediaWithAlbum, error) {
	return r.findIndexedMedias(ctx, MediaByTagIndexedKeyPK(owner, tag), func(media *catalog.MediaMeta) bool {
		return slices.Contains(media.Tags, tag)
	})
}

// FindTaggedMedias returns every media of the owner carrying at least one tag, newest first, read from the
// TagsByOwnerIndex: a media carrying several tags is read once.
func (r *Repository) FindTaggedMedias(ctx context.Context, owner ownermodel.Owner) ([]*catalog.MediaWithAlbum, error) {
	expr, err := expression.NewBuilder().
		WithKeyCondition(expression.Key("TagsByOwnerPK").Equal(expression.Value(owner.Value()))).
		Build()
	if err != nil {
		return nil, err
	}

	return r.readIndexedMedias(ctx, &dynamodb.QueryInput{
		TableName:                 &r.table,
		IndexName:                 aws.String(tagsByOwnerIndex),
		ExpressionAttributeNames:  expr.Names(),
		ExpressionAttributeValues: expr.Values(),
		KeyConditionExpression:    expr.KeyCondition(),
	}, owner.Value(), func(media *catalog.MediaMeta) bool {
		return len(media.Tags) > 0
	})
}
