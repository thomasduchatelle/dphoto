package catalog

import (
	"context"

	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

// FavoriteRepository persists the likes of the users on a media.
type FavoriteRepository interface {
	// AddFavorite is idempotent, and returns MediaNotFoundError if the owner does not have the media.
	AddFavorite(ctx context.Context, owner ownermodel.Owner, mediaId MediaId, userId usermodel.UserId) error
	// RemoveFavorite is idempotent.
	RemoveFavorite(ctx context.Context, owner ownermodel.Owner, mediaId MediaId, userId usermodel.UserId) error
}

// FavoriteService lets a user like and unlike a media. Who may like a media (anyone who can view it)
// is enforced by the ACL, before reaching this service.
type FavoriteService struct {
	FavoriteRepository FavoriteRepository
}

func NewFavoriteService(favoriteRepository FavoriteRepository) *FavoriteService {
	return &FavoriteService{
		FavoriteRepository: favoriteRepository,
	}
}

func (s *FavoriteService) AddFavorite(ctx context.Context, owner ownermodel.Owner, mediaId MediaId, userId usermodel.UserId) error {
	if err := userId.IsValid(); err != nil {
		return err
	}
	return s.FavoriteRepository.AddFavorite(ctx, owner, mediaId, userId)
}

func (s *FavoriteService) RemoveFavorite(ctx context.Context, owner ownermodel.Owner, mediaId MediaId, userId usermodel.UserId) error {
	if err := userId.IsValid(); err != nil {
		return err
	}
	return s.FavoriteRepository.RemoveFavorite(ctx, owner, mediaId, userId)
}
