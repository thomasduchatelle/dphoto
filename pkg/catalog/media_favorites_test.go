package catalog_test

import (
	"context"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

var (
	favoriteOwner   = ownermodel.Owner("tony@stark.com")
	favoriteMediaId = catalog.MediaId("media-1")
	favoriteAlbum   = catalog.NewAlbumIdFromStrings("tony@stark.com", "/2024-01_Holiday")
	pepper          = usermodel.UserId("pepper@stark.com")
)

func isAnInvalidUserError(t assert.TestingT, err error, i ...interface{}) bool {
	return assert.ErrorIs(t, err, usermodel.InvalidUserEmailError, i...)
}

func TestFavoriteService_AddFavorite(t *testing.T) {
	type fields struct {
		FavoriteRepository *CatalogInMemory
	}
	type args struct {
		owner   ownermodel.Owner
		mediaId catalog.MediaId
		userId  usermodel.UserId
	}
	tests := []struct {
		name            string
		fields          fields
		args            args
		expectFavorites map[catalog.MediaId][]usermodel.UserId
		wantErr         assert.ErrorAssertionFunc
	}{
		{
			name: "it should reject the like of an invalid user",
			fields: fields{
				FavoriteRepository: NewCatalogInMemory(withMedias(favoriteAlbum, &catalog.MediaMeta{Id: favoriteMediaId})),
			},
			args:            args{owner: favoriteOwner, mediaId: favoriteMediaId, userId: ""},
			expectFavorites: map[catalog.MediaId][]usermodel.UserId{},
			wantErr:         isAnInvalidUserError,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			service := catalog.NewFavoriteService(tt.fields.FavoriteRepository)
			err := service.AddFavorite(context.Background(), tt.args.owner, tt.args.mediaId, tt.args.userId)
			tt.wantErr(t, err)
			assert.Equal(t, tt.expectFavorites, tt.fields.FavoriteRepository.FavoritesByMedia())
		})
	}
}

func TestFavoriteService_RemoveFavorite(t *testing.T) {
	type fields struct {
		FavoriteRepository *CatalogInMemory
	}
	type args struct {
		owner   ownermodel.Owner
		mediaId catalog.MediaId
		userId  usermodel.UserId
	}
	tests := []struct {
		name            string
		fields          fields
		args            args
		expectFavorites map[catalog.MediaId][]usermodel.UserId
		wantErr         assert.ErrorAssertionFunc
	}{
		{
			name: "it should reject the unlike of an invalid user",
			fields: fields{
				FavoriteRepository: NewCatalogInMemory(withMedias(favoriteAlbum, &catalog.MediaMeta{Id: favoriteMediaId, FavoritedBy: []usermodel.UserId{pepper}})),
			},
			args:            args{owner: favoriteOwner, mediaId: favoriteMediaId, userId: ""},
			expectFavorites: map[catalog.MediaId][]usermodel.UserId{favoriteMediaId: {pepper}},
			wantErr:         isAnInvalidUserError,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			service := catalog.NewFavoriteService(tt.fields.FavoriteRepository)
			err := service.RemoveFavorite(context.Background(), tt.args.owner, tt.args.mediaId, tt.args.userId)
			tt.wantErr(t, err)
			assert.Equal(t, tt.expectFavorites, tt.fields.FavoriteRepository.FavoritesByMedia())
		})
	}
}
