package catalogacl

import (
	"context"
	"github.com/pkg/errors"
	"github.com/thomasduchatelle/dphoto/pkg/acl/aclcore"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

var (
	ErrAccessDenied = errors.New("access denied")
)

type HasPermissionPort interface {
	FindScopesByIdCtx(ctx context.Context, ids ...aclcore.ScopeId) ([]*aclcore.Scope, error)
	ListScopesByUser(ctx context.Context, email usermodel.UserId, types ...aclcore.ScopeType) ([]*aclcore.Scope, error)
}

type CatalogQueriesPort interface {
	FindMediaOwnership(ctx context.Context, owner ownermodel.Owner, mediaId catalog.MediaId) (*catalog.AlbumId, error)
}

type CatalogAuthorizer struct {
	HasPermissionPort  HasPermissionPort
	CatalogQueriesPort CatalogQueriesPort
}

func (a *CatalogAuthorizer) IsAuthorisedToListMedias(ctx context.Context, userId usermodel.CurrentUser, albumId catalog.AlbumId) error {
	if userId.Owner != nil && *userId.Owner == albumId.Owner {
		return nil
	}

	permissions, err := a.HasPermissionPort.FindScopesByIdCtx(ctx, aclcore.ScopeId{
		Type:          aclcore.AlbumVisitorScope,
		GrantedTo:     userId.UserId,
		ResourceOwner: albumId.Owner,
		ResourceId:    albumId.FolderName.String(),
	})
	if err != nil {
		return errors.Wrapf(err, "failed to check permissions for user %s on album %s", userId.UserId, albumId)
	}

	if len(permissions) > 0 {
		return nil
	}

	return errors.Wrapf(ErrAccessDenied, "user %s is not authorised to list medias from album %s", userId.UserId, albumId)
}

func (a *CatalogAuthorizer) IsAuthorisedToViewMedia(ctx context.Context, currentUser usermodel.CurrentUser, owner ownermodel.Owner, mediaId catalog.MediaId) error {
	if currentUser.Owner != nil && *currentUser.Owner == owner {
		return nil
	}

	albumId, err := a.CatalogQueriesPort.FindMediaOwnership(ctx, owner, mediaId)
	if err != nil {
		return errors.Wrapf(aclcore.AccessForbiddenError, err.Error())
	}

	scopes, err := a.HasPermissionPort.FindScopesByIdCtx(ctx, scopesGrantingViewMedia(currentUser.UserId, catalog.AlbumId{Owner: owner, FolderName: albumId.FolderName}, mediaId)...)
	if err != nil {
		return err
	}
	if len(scopes) == 0 {
		return errors.Wrapf(aclcore.AccessForbiddenError, "reading media %s/%s has been denied.", owner, mediaId)
	}

	return nil
}

// scopesGrantingViewMedia are the scopes of which any one grants the user to view the media, when they are not its owner.
func scopesGrantingViewMedia(userId usermodel.UserId, albumId catalog.AlbumId, mediaId catalog.MediaId) []aclcore.ScopeId {
	return []aclcore.ScopeId{
		{
			Type:          aclcore.MainOwnerScope,
			GrantedTo:     userId,
			ResourceOwner: albumId.Owner,
		},
		{
			Type:          aclcore.AlbumVisitorScope,
			GrantedTo:     userId,
			ResourceOwner: albumId.Owner,
			ResourceId:    albumId.FolderName.String(),
		},
		{
			Type:          aclcore.MediaVisitorScope,
			GrantedTo:     userId,
			ResourceOwner: albumId.Owner,
			ResourceId:    mediaId.Value(),
		},
	}
}

func (a *CatalogAuthorizer) CanShareAlbum(ctx context.Context, user usermodel.CurrentUser, albumId catalog.AlbumId) error {
	if user.Owner != nil && *user.Owner == albumId.Owner {
		return nil
	}

	permissions, err := a.HasPermissionPort.FindScopesByIdCtx(ctx, aclcore.ScopeId{
		Type:          aclcore.MainOwnerScope,
		GrantedTo:     user.UserId,
		ResourceOwner: albumId.Owner,
	})
	if err != nil {
		return errors.Wrapf(err, "failed to check permissions for user %s on album %s", user.UserId, albumId)
	}
	if len(permissions) > 0 {
		return nil
	}

	return aclcore.AccessForbiddenError
}

func (a *CatalogAuthorizer) CanCreateAlbum(ctx context.Context, user usermodel.CurrentUser) (*ownermodel.Owner, error) {
	if user.Owner != nil {
		return user.Owner, nil
	}

	permissions, err := a.HasPermissionPort.ListScopesByUser(ctx, user.UserId, aclcore.MainOwnerScope)
	if err != nil {
		return nil, errors.Wrapf(err, "failed to check permissions for user %s", user.UserId)
	}
	if len(permissions) > 0 {
		return &permissions[0].ResourceOwner, nil
	}

	return nil, aclcore.AccessForbiddenError
}

// CanManageTags returns nil if the user owns the resources of owner (and may therefore tag,
// untag, and browse by tag their medias), or an error otherwise. Tags are owner-only: visitor
// access is out of scope.
func (a *CatalogAuthorizer) CanManageTags(ctx context.Context, user usermodel.CurrentUser, owner ownermodel.Owner) error {
	if user.Owner != nil && *user.Owner == owner {
		return nil
	}

	permissions, err := a.HasPermissionPort.ListScopesByUser(ctx, user.UserId, aclcore.MainOwnerScope)
	if err != nil {
		return errors.Wrapf(err, "failed to check permissions for user %s", user.UserId)
	}
	for _, perm := range permissions {
		if perm.ResourceOwner == owner {
			return nil
		}
	}

	return aclcore.AccessForbiddenError
}

// CanDeleteAlbum returns nil if the user is allowed to delete the album, or an error otherwise.
func (a *CatalogAuthorizer) CanDeleteAlbum(ctx context.Context, user usermodel.CurrentUser, albumId catalog.AlbumId) error {
	if user.Owner != nil && *user.Owner == albumId.Owner {
		return nil
	}

	permissions, err := a.HasPermissionPort.ListScopesByUser(ctx, user.UserId, aclcore.MainOwnerScope)
	if err != nil {
		return errors.Wrapf(err, "failed to check permissions for user %s", user.UserId)
	}
	for _, perm := range permissions {
		if perm.ResourceOwner == albumId.Owner {
			return nil
		}
	}

	return aclcore.AccessForbiddenError
}

// CanAmendAlbumDates returns nil if the user is allowed to amend the album dates, or an error otherwise.
func (a *CatalogAuthorizer) CanAmendAlbumDates(ctx context.Context, user usermodel.CurrentUser, albumId catalog.AlbumId) error {
	if user.Owner != nil && *user.Owner == albumId.Owner {
		return nil
	}

	permissions, err := a.HasPermissionPort.ListScopesByUser(ctx, user.UserId, aclcore.MainOwnerScope)
	if err != nil {
		return errors.Wrapf(err, "failed to check permissions for user %s", user.UserId)
	}
	for _, perm := range permissions {
		if perm.ResourceOwner == albumId.Owner {
			return nil
		}
	}

	return aclcore.AccessForbiddenError
}

// CanRenameAlbum returns nil if the user is allowed to rename the album, or an error otherwise.
func (a *CatalogAuthorizer) CanRenameAlbum(ctx context.Context, user usermodel.CurrentUser, albumId catalog.AlbumId) error {
	if user.Owner != nil && *user.Owner == albumId.Owner {
		return nil
	}

	permissions, err := a.HasPermissionPort.ListScopesByUser(ctx, user.UserId, aclcore.MainOwnerScope)
	if err != nil {
		return errors.Wrapf(err, "failed to check permissions for user %s", user.UserId)
	}
	for _, perm := range permissions {
		if perm.ResourceOwner == albumId.Owner {
			return nil
		}
	}

	return aclcore.AccessForbiddenError
}
