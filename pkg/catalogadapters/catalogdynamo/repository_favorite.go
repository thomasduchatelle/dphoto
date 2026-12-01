package catalogdynamo

import (
	"context"
	"slices"

	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/expression"
	"github.com/pkg/errors"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

// AddFavorite records the like of the user: the user is added to the #METADATA FavoritedBy String
// Set, then the FAVORITE# sibling is written with the version minted by that update. It is
// idempotent, and rejects a media the owner does not have (MediaNotFoundError).
func (r *Repository) AddFavorite(ctx context.Context, owner ownermodel.Owner, mediaId catalog.MediaId, userId usermodel.UserId) error {
	updated, err := r.updateIndexedSet(ctx, owner, mediaId, expression.Add(expression.Name("FavoritedBy"), expression.Value(stringSet(userId.Value()))))
	if err != nil {
		return err
	}

	item, err := marshalFavorite(owner, mediaId, updated.DateTime, userId, updated.IndexVersion)
	if err != nil {
		return errors.Wrapf(err, "failed to marshal favorite of %s for media %s/%s", userId, owner, mediaId)
	}
	return errors.Wrapf(r.putIndexSibling(ctx, item, updated.IndexVersion), "failed to add favorite of %s to media %s/%s", userId, owner, mediaId)
}

// RemoveFavorite removes the like of the user: the user is removed from the #METADATA FavoritedBy
// String Set, then the FAVORITE# sibling is deleted unless a later AddFavorite claimed it. It is
// idempotent (removing an absent like, or a like of a media that does not exist, succeeds).
func (r *Repository) RemoveFavorite(ctx context.Context, owner ownermodel.Owner, mediaId catalog.MediaId, userId usermodel.UserId) error {
	updated, err := r.updateIndexedSet(ctx, owner, mediaId, expression.Delete(expression.Name("FavoritedBy"), expression.Value(stringSet(userId.Value()))))
	if errors.Is(err, catalog.MediaNotFoundError) {
		return nil
	}
	if err != nil {
		return err
	}

	return errors.Wrapf(r.deleteIndexSibling(ctx, FavoritePrimaryKey(owner, mediaId, userId), updated.IndexVersion), "failed to remove favorite of %s from media %s/%s", userId, owner, mediaId)
}

// FindFavoriteMedias returns the medias liked by the user, across owners, newest first, read from the MediaByTagIndex.
// It does not check the user can still view them.
func (r *Repository) FindFavoriteMedias(ctx context.Context, userId usermodel.UserId) ([]*catalog.MediaWithAlbum, error) {
	return r.findIndexedMedias(ctx, MediaByFavoriteIndexedKeyPK(userId), func(media *catalog.MediaMeta) bool {
		return slices.Contains(media.FavoritedBy, userId)
	})
}
