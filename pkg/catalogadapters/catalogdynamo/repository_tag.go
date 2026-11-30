package catalogdynamo

import (
	"context"
	"slices"

	"github.com/pkg/errors"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

// AddTag attaches the tag to the owner's media: the tag is added to the #METADATA Tags String Set, the tag registry
// counts one more media if the media did not carry the tag yet, then the TAG# sibling is written with the version
// minted by the set update. It is idempotent and owner-only (MediaNotFoundError on a media the owner does not have).
func (r *Repository) AddTag(ctx context.Context, owner ownermodel.Owner, mediaId catalog.MediaId, tag catalog.Tag) error {
	updated, err := r.addToIndexedSet(ctx, owner, mediaId, "Tags", tag.String())
	if err != nil {
		return err
	}

	if !updated.WasMember {
		if err := r.countTaggedMedias(ctx, owner, tag, 1); err != nil {
			return err
		}
	}

	item, err := marshalTag(owner, mediaId, updated.DateTime, tag, updated.IndexVersion)
	if err != nil {
		return errors.Wrapf(err, "failed to marshal tag %s for media %s/%s", tag, owner, mediaId)
	}
	return errors.Wrapf(r.putIndexSibling(ctx, item, updated.IndexVersion), "failed to add tag %s to media %s/%s", tag, owner, mediaId)
}

// RemoveTag detaches the tag from the owner's media: the tag is removed from the #METADATA Tags String Set, the tag
// registry counts one less media if the media carried the tag, then the TAG# sibling is deleted unless a later AddTag
// claimed it. It is idempotent (removing an absent tag, or a tag of a media that does not exist, succeeds).
func (r *Repository) RemoveTag(ctx context.Context, owner ownermodel.Owner, mediaId catalog.MediaId, tag catalog.Tag) error {
	updated, err := r.deleteFromIndexedSet(ctx, owner, mediaId, "Tags", tag.String())
	if errors.Is(err, catalog.MediaNotFoundError) {
		return nil
	}
	if err != nil {
		return err
	}

	if updated.WasMember {
		if err := r.countTaggedMedias(ctx, owner, tag, -1); err != nil {
			return err
		}
	}

	return errors.Wrapf(r.deleteIndexSibling(ctx, TagPrimaryKey(owner, mediaId, tag), updated.IndexVersion), "failed to remove tag %s from media %s/%s", tag, owner, mediaId)
}

// FindMediasByTag returns the medias of the owner carrying the tag, newest first, read from the MediaByTagIndex.
func (r *Repository) FindMediasByTag(ctx context.Context, owner ownermodel.Owner, tag catalog.Tag) ([]*catalog.MediaWithAlbum, error) {
	return r.findIndexedMedias(ctx, MediaByTagIndexedKeyPK(owner, tag), func(media *catalog.MediaMeta) bool {
		return slices.Contains(media.Tags, tag)
	})
}
