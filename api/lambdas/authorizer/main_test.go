package main

import (
	"context"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/thomasduchatelle/dphoto/pkg/acl/aclcore"
	"github.com/thomasduchatelle/dphoto/pkg/acl/catalogacl"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

func TestCheckPermissions(t *testing.T) {
	tonyOwner := ownermodel.Owner("tony@stark.com")
	natashaOwner := ownermodel.Owner("natasha@romanoff.com")
	tony := usermodel.CurrentUser{UserId: "tony@stark.com", Owner: &tonyOwner}
	natasha := usermodel.CurrentUser{UserId: "natasha@romanoff.com", Owner: &natashaOwner}
	pepper := usermodel.CurrentUser{UserId: "pepper@stark.com"}

	mediaId := catalog.MediaId("media-1")
	albumId := catalog.NewAlbumIdFromStrings(tonyOwner.Value(), "/2024-01_Holiday")

	const (
		albumPath    = "/api/v1/owners/tony@stark.com/albums/2024-01_Holiday"
		mediaPath    = "/api/v1/owners/tony@stark.com/medias/media-1"
		favoritePath = mediaPath + "/favorite"
		tagPath      = mediaPath + "/tags/people:luke"
	)

	mediaInAlbum := func() *catalog.MediaQueriesInMemory {
		return &catalog.MediaQueriesInMemory{
			Medias: []catalog.InMemoryMedia{catalog.NewInMemoryMedia(mediaId, albumId)},
		}
	}
	pepperIsAlbumVisitor := func() *aclcore.ScopeReadRepositoryInMemory {
		return &aclcore.ScopeReadRepositoryInMemory{Scopes: []*aclcore.Scope{
			{Type: aclcore.AlbumVisitorScope, GrantedTo: pepper.UserId, ResourceOwner: tonyOwner, ResourceId: albumId.FolderName.String()},
		}}
	}
	pepperIsMediaVisitor := func() *aclcore.ScopeReadRepositoryInMemory {
		return &aclcore.ScopeReadRepositoryInMemory{Scopes: []*aclcore.Scope{
			{Type: aclcore.MediaVisitorScope, GrantedTo: pepper.UserId, ResourceOwner: tonyOwner, ResourceId: mediaId.Value()},
		}}
	}

	isAnAccessForbiddenError := func(t assert.TestingT, err error, i ...interface{}) bool {
		return assert.ErrorIs(t, err, aclcore.AccessForbiddenError, i...)
	}
	isNotAnAccessForbiddenError := func(t assert.TestingT, err error, i ...interface{}) bool {
		return assert.Error(t, err, i...) && assert.NotErrorIs(t, err, aclcore.AccessForbiddenError, i...)
	}

	type fields struct {
		HasPermissionPort  catalogacl.HasPermissionPort
		CatalogQueriesPort catalogacl.CatalogQueriesPort
	}
	type args struct {
		user     usermodel.CurrentUser
		routeKey string
		rawPath  string
	}
	tests := []struct {
		name    string
		fields  fields
		args    args
		wantErr assert.ErrorAssertionFunc
	}{
		{
			name:    "it should GRANT any authenticated user to list albums",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: pepper, routeKey: "GET /api/v1/albums", rawPath: "/api/v1/albums"},
			wantErr: assert.NoError,
		},
		{
			name:    "it should GRANT the owner to list the medias of their album",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: tony, routeKey: "GET /api/v1/owners/{owner}/albums/{folderName}/medias", rawPath: albumPath + "/medias"},
			wantErr: assert.NoError,
		},
		{
			name:    "it should GRANT a visitor of the album to list its medias",
			fields:  fields{HasPermissionPort: pepperIsAlbumVisitor(), CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: pepper, routeKey: "GET /api/v1/owners/{owner}/albums/{folderName}/medias", rawPath: albumPath + "/medias"},
			wantErr: assert.NoError,
		},
		{
			name:    "it should DENY another owner to list the medias of the album",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: natasha, routeKey: "GET /api/v1/owners/{owner}/albums/{folderName}/medias", rawPath: albumPath + "/medias"},
			wantErr: isAnAccessForbiddenError,
		},
		{
			name:    "it should GRANT an owner to create an album",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: tony, routeKey: "POST /api/v1/albums", rawPath: "/api/v1/albums"},
			wantErr: assert.NoError,
		},
		{
			name:    "it should DENY a user without owner to create an album",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: pepper, routeKey: "POST /api/v1/albums", rawPath: "/api/v1/albums"},
			wantErr: isAnAccessForbiddenError,
		},
		{
			name:    "it should GRANT the owner to delete their album",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: tony, routeKey: "DELETE /api/v1/owners/{owner}/albums/{folderName}", rawPath: albumPath},
			wantErr: assert.NoError,
		},
		{
			name:    "it should DENY another owner to delete the album",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: natasha, routeKey: "DELETE /api/v1/owners/{owner}/albums/{folderName}", rawPath: albumPath},
			wantErr: isAnAccessForbiddenError,
		},
		{
			name:    "it should GRANT the owner to amend the dates of their album",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: tony, routeKey: "PUT /api/v1/owners/{owner}/albums/{folderName}/dates", rawPath: albumPath + "/dates"},
			wantErr: assert.NoError,
		},
		{
			name:    "it should DENY another owner to amend the dates of the album",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: natasha, routeKey: "PUT /api/v1/owners/{owner}/albums/{folderName}/dates", rawPath: albumPath + "/dates"},
			wantErr: isAnAccessForbiddenError,
		},
		{
			name:    "it should GRANT the owner to rename their album",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: tony, routeKey: "PUT /api/v1/owners/{owner}/albums/{folderName}/name", rawPath: albumPath + "/name"},
			wantErr: assert.NoError,
		},
		{
			name:    "it should DENY another owner to rename the album",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: natasha, routeKey: "PUT /api/v1/owners/{owner}/albums/{folderName}/name", rawPath: albumPath + "/name"},
			wantErr: isAnAccessForbiddenError,
		},
		{
			name:    "it should GRANT the owner to refresh the covers of their album",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: tony, routeKey: "POST /api/v1/owners/{owner}/albums/{folderName}/covers/refresh", rawPath: albumPath + "/covers/refresh"},
			wantErr: assert.NoError,
		},
		{
			name:    "it should DENY another owner to refresh the covers of the album",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: natasha, routeKey: "POST /api/v1/owners/{owner}/albums/{folderName}/covers/refresh", rawPath: albumPath + "/covers/refresh"},
			wantErr: isAnAccessForbiddenError,
		},
		{
			name:    "it should GRANT the owner to tag their media",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: mediaInAlbum()},
			args:    args{user: tony, routeKey: "PUT /api/v1/owners/{owner}/medias/{mediaId}/tags/{tag}", rawPath: tagPath},
			wantErr: assert.NoError,
		},
		{
			name:    "it should DENY a visitor of the media to tag it",
			fields:  fields{HasPermissionPort: pepperIsMediaVisitor(), CatalogQueriesPort: mediaInAlbum()},
			args:    args{user: pepper, routeKey: "PUT /api/v1/owners/{owner}/medias/{mediaId}/tags/{tag}", rawPath: tagPath},
			wantErr: isAnAccessForbiddenError,
		},
		{
			name:    "it should GRANT the owner to untag their media",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: mediaInAlbum()},
			args:    args{user: tony, routeKey: "DELETE /api/v1/owners/{owner}/medias/{mediaId}/tags/{tag}", rawPath: tagPath},
			wantErr: assert.NoError,
		},
		{
			name:    "it should DENY a visitor of the media to untag it",
			fields:  fields{HasPermissionPort: pepperIsMediaVisitor(), CatalogQueriesPort: mediaInAlbum()},
			args:    args{user: pepper, routeKey: "DELETE /api/v1/owners/{owner}/medias/{mediaId}/tags/{tag}", rawPath: tagPath},
			wantErr: isAnAccessForbiddenError,
		},
		{
			name:    "it should GRANT the owner to list their tags",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: tony, routeKey: "GET /api/v1/owners/{owner}/tags", rawPath: "/api/v1/owners/tony@stark.com/tags"},
			wantErr: assert.NoError,
		},
		{
			name:    "it should DENY a visitor of the media to list the tags of its owner",
			fields:  fields{HasPermissionPort: pepperIsMediaVisitor(), CatalogQueriesPort: mediaInAlbum()},
			args:    args{user: pepper, routeKey: "GET /api/v1/owners/{owner}/tags", rawPath: "/api/v1/owners/tony@stark.com/tags"},
			wantErr: isAnAccessForbiddenError,
		},
		{
			name:    "it should DENY another owner to list the tags of an owner",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: natasha, routeKey: "GET /api/v1/owners/{owner}/tags", rawPath: "/api/v1/owners/tony@stark.com/tags"},
			wantErr: isAnAccessForbiddenError,
		},
		{
			name:    "it should GRANT any authenticated user to search medias",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: pepper, routeKey: "GET /api/v1/medias", rawPath: "/api/v1/medias"},
			wantErr: assert.NoError,
		},
		{
			name:    "it should reject the removed route listing the medias of an owner by tag",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: tony, routeKey: "GET /api/v1/owners/{owner}/tags/{tag}/medias", rawPath: "/api/v1/owners/tony@stark.com/tags/people:luke/medias"},
			wantErr: isNotAnAccessForbiddenError,
		},
		{
			name:    "it should GRANT the owner of the media to like it",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: mediaInAlbum()},
			args:    args{user: tony, routeKey: "PUT /api/v1/owners/{owner}/medias/{mediaId}/favorite", rawPath: favoritePath},
			wantErr: assert.NoError,
		},
		{
			name:    "it should GRANT a visitor of the album, without owner, to like the media",
			fields:  fields{HasPermissionPort: pepperIsAlbumVisitor(), CatalogQueriesPort: mediaInAlbum()},
			args:    args{user: pepper, routeKey: "PUT /api/v1/owners/{owner}/medias/{mediaId}/favorite", rawPath: favoritePath},
			wantErr: assert.NoError,
		},
		{
			name:    "it should DENY a user who cannot view the media to like it",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: mediaInAlbum()},
			args:    args{user: natasha, routeKey: "PUT /api/v1/owners/{owner}/medias/{mediaId}/favorite", rawPath: favoritePath},
			wantErr: isAnAccessForbiddenError,
		},
		{
			name:    "it should GRANT a visitor of the media to unlike it",
			fields:  fields{HasPermissionPort: pepperIsMediaVisitor(), CatalogQueriesPort: mediaInAlbum()},
			args:    args{user: pepper, routeKey: "DELETE /api/v1/owners/{owner}/medias/{mediaId}/favorite", rawPath: favoritePath},
			wantErr: assert.NoError,
		},
		{
			name:    "it should DENY a user who cannot view the media to unlike it",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: mediaInAlbum()},
			args:    args{user: natasha, routeKey: "DELETE /api/v1/owners/{owner}/medias/{mediaId}/favorite", rawPath: favoritePath},
			wantErr: isAnAccessForbiddenError,
		},
		{
			name:    "it should GRANT a visitor of the media to download it",
			fields:  fields{HasPermissionPort: pepperIsMediaVisitor(), CatalogQueriesPort: mediaInAlbum()},
			args:    args{user: pepper, routeKey: "GET /api/v1/owners/{owner}/medias/{mediaId}/{filename}", rawPath: mediaPath + "/photo.jpg"},
			wantErr: assert.NoError,
		},
		{
			name:    "it should DENY a user who cannot view the media to download it",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: mediaInAlbum()},
			args:    args{user: natasha, routeKey: "GET /api/v1/owners/{owner}/medias/{mediaId}/{filename}", rawPath: mediaPath + "/photo.jpg"},
			wantErr: isAnAccessForbiddenError,
		},
		{
			name:    "it should GRANT the owner to share their album",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: tony, routeKey: "PUT /api/v1/owners/{owner}/albums/{folderName}/shares/{email}", rawPath: albumPath + "/shares/pepper@stark.com"},
			wantErr: assert.NoError,
		},
		{
			name:    "it should DENY another owner to share the album",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: natasha, routeKey: "PUT /api/v1/owners/{owner}/albums/{folderName}/shares/{email}", rawPath: albumPath + "/shares/pepper@stark.com"},
			wantErr: isAnAccessForbiddenError,
		},
		{
			name:    "it should GRANT the owner to revoke a share of their album",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: tony, routeKey: "DELETE /api/v1/owners/{owner}/albums/{folderName}/shares/{email}", rawPath: albumPath + "/shares/pepper@stark.com"},
			wantErr: assert.NoError,
		},
		{
			name:    "it should DENY another owner to revoke a share of the album",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: natasha, routeKey: "DELETE /api/v1/owners/{owner}/albums/{folderName}/shares/{email}", rawPath: albumPath + "/shares/pepper@stark.com"},
			wantErr: isAnAccessForbiddenError,
		},
		{
			name:    "it should GRANT any authenticated user to list owners",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: pepper, routeKey: "GET /api/v1/owners", rawPath: "/api/v1/owners"},
			wantErr: assert.NoError,
		},
		{
			name:    "it should GRANT any authenticated user to list users",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: pepper, routeKey: "GET /api/v1/users", rawPath: "/api/v1/users"},
			wantErr: assert.NoError,
		},
		{
			name:    "it should reject a path matching no route",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: tony, routeKey: "GET /api/v1/nonexistent", rawPath: "/api/v1/nonexistent"},
			wantErr: isNotAnAccessForbiddenError,
		},
		{
			name:    "it should reject a known path requested with an unsupported method",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: mediaInAlbum()},
			args:    args{user: tony, routeKey: "POST /api/v1/owners/{owner}/medias/{mediaId}/favorite", rawPath: favoritePath},
			wantErr: isNotAnAccessForbiddenError,
		},
		{
			name:    "it should reject a path with an empty path parameter",
			fields:  fields{HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}, CatalogQueriesPort: &catalog.MediaQueriesInMemory{}},
			args:    args{user: tony, routeKey: "GET /api/v1/owners/{owner}/albums/{folderName}/medias", rawPath: "/api/v1/owners/tony@stark.com/albums//medias"},
			wantErr: isNotAnAccessForbiddenError,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			authoriser := &catalogacl.CatalogAuthorizer{
				HasPermissionPort:  tt.fields.HasPermissionPort,
				CatalogQueriesPort: tt.fields.CatalogQueriesPort,
			}

			err := checkPermissions(context.Background(), authoriser, tt.args.user, tt.args.routeKey, tt.args.rawPath)
			tt.wantErr(t, err)
		})
	}
}
