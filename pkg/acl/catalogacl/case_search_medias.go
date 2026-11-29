package catalogacl

import (
	"context"
	"slices"

	"github.com/pkg/errors"
	"github.com/thomasduchatelle/dphoto/pkg/acl/aclcore"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

type MediaSearchPort interface {
	ListMediasByTag(ctx context.Context, owner ownermodel.Owner, tag catalog.Tag) ([]*catalog.MediaWithAlbum, error)
	ListFavoriteMedias(ctx context.Context, userId usermodel.UserId) ([]*catalog.MediaWithAlbum, error)
}

// SearchMediasCase searches the medias across albums, and only returns the medias the current user can view.
type SearchMediasCase struct {
	MediaSearchPort   MediaSearchPort
	HasPermissionPort HasPermissionPort
}

// ListMediasByTag returns the medias of the owner of the user carrying the tag, newest first. Tags are private to the
// owner of the medias (ADR-0007): a user without owner, or restricting the search to another owner, finds none.
func (s *SearchMediasCase) ListMediasByTag(ctx context.Context, user usermodel.CurrentUser, tag catalog.Tag, owner *ownermodel.Owner) ([]*catalog.MediaWithAlbum, error) {
	if user.Owner == nil || (owner != nil && *owner != *user.Owner) {
		return nil, nil
	}

	return s.MediaSearchPort.ListMediasByTag(ctx, *user.Owner, tag)
}

// ListFavoriteMedias returns the medias liked by the user, newest first, restricted to the ones they can still view
// with the rules of IsAuthorisedToViewMedia. A like on a media the user can no longer view is hidden, not deleted
// (ADR-0007): it is returned again once the access is granted again.
func (s *SearchMediasCase) ListFavoriteMedias(ctx context.Context, user usermodel.CurrentUser, owner *ownermodel.Owner) ([]*catalog.MediaWithAlbum, error) {
	medias, err := s.MediaSearchPort.ListFavoriteMedias(ctx, user.UserId)
	if err != nil || len(medias) == 0 {
		return nil, err
	}

	scopes, err := s.HasPermissionPort.ListScopesByUser(ctx, user.UserId, aclcore.MainOwnerScope, aclcore.AlbumVisitorScope, aclcore.MediaVisitorScope)
	if err != nil {
		return nil, errors.Wrapf(err, "failed to load the scopes of user %s", user.UserId)
	}
	granted := make(map[aclcore.ScopeId]bool, len(scopes))
	for _, scope := range scopes {
		granted[scope.Id()] = true
	}

	var viewable []*catalog.MediaWithAlbum
	for _, media := range medias {
		if owner != nil && media.AlbumId.Owner != *owner {
			continue
		}
		if canViewMedia(user, granted, media.AlbumId, media.Id) {
			viewable = append(viewable, media)
		}
	}
	return viewable, nil
}

func canViewMedia(user usermodel.CurrentUser, granted map[aclcore.ScopeId]bool, albumId catalog.AlbumId, mediaId catalog.MediaId) bool {
	if user.Owner != nil && *user.Owner == albumId.Owner {
		return true
	}

	return slices.ContainsFunc(scopesGrantingViewMedia(user.UserId, albumId, mediaId), func(id aclcore.ScopeId) bool {
		return granted[id]
	})
}
