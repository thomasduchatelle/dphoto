package catalogacl

import (
	"context"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/thomasduchatelle/dphoto/pkg/acl/aclcore"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

func TestSearchMediasCase_ListFavoriteMedias(t *testing.T) {
	tonyOwner := ownermodel.Owner("tony@stark.com")
	natashaOwner := ownermodel.Owner("natasha@romanoff.com")
	tony := usermodel.CurrentUser{UserId: "tony@stark.com", Owner: &tonyOwner}
	pepper := usermodel.CurrentUser{UserId: "pepper@stark.com"}

	holidays := catalog.NewAlbumIdFromStrings(tonyOwner.Value(), "/2024-01_Holiday")
	summer := catalog.NewAlbumIdFromStrings(tonyOwner.Value(), "/2024-07_Summer")
	budapest := catalog.NewAlbumIdFromStrings(natashaOwner.Value(), "/2024-03_Budapest")
	natashaHolidays := catalog.NewAlbumIdFromStrings(natashaOwner.Value(), holidays.FolderName.String())

	holidayMedia := likedMedia("holiday-media", holidays, pepper.UserId, tony.UserId)
	summerMedia := likedMedia("summer-media", summer, pepper.UserId)
	budapestMedia := likedMedia("budapest-media", budapest, pepper.UserId)
	holidayMediaMovedToSummer := likedMedia("holiday-media", summer, pepper.UserId)

	mediasLikedByPepper := func() *catalog.MediaQueriesInMemory {
		return &catalog.MediaQueriesInMemory{Medias: []catalog.InMemoryMedia{summerMedia, budapestMedia, holidayMedia}}
	}

	type fields struct {
		MediaSearchPort   MediaSearchPort
		HasPermissionPort HasPermissionPort
	}
	type args struct {
		user  usermodel.CurrentUser
		owner *ownermodel.Owner
	}
	tests := []struct {
		name    string
		fields  fields
		args    args
		want    []*catalog.MediaWithAlbum
		wantErr assert.ErrorAssertionFunc
	}{
		{
			name: "it should return the medias liked by the user in the albums shared with them, across owners, newest first",
			fields: fields{
				MediaSearchPort: mediasLikedByPepper(),
				HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{Scopes: []*aclcore.Scope{
					visitorAlbumPermission(pepper.UserId, holidays),
					visitorAlbumPermission(pepper.UserId, summer),
					visitorAlbumPermission(pepper.UserId, budapest),
				}},
			},
			args:    args{user: pepper},
			want:    withAlbums(summerMedia, budapestMedia, holidayMedia),
			wantErr: assert.NoError,
		},
		{
			name: "it should hide the liked medias of the albums no longer shared with the user",
			fields: fields{
				MediaSearchPort: mediasLikedByPepper(),
				HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{Scopes: []*aclcore.Scope{
					visitorAlbumPermission(pepper.UserId, summer),
				}},
			},
			args:    args{user: pepper},
			want:    withAlbums(summerMedia),
			wantErr: assert.NoError,
		},
		{
			name: "it should return a liked media shared directly with the user",
			fields: fields{
				MediaSearchPort: mediasLikedByPepper(),
				HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{Scopes: []*aclcore.Scope{
					{Type: aclcore.MediaVisitorScope, GrantedTo: pepper.UserId, ResourceOwner: tonyOwner, ResourceId: holidayMedia.Id.Value()},
				}},
			},
			args:    args{user: pepper},
			want:    withAlbums(holidayMedia),
			wantErr: assert.NoError,
		},
		{
			name: "it should hide a liked media moved to an album not shared with the user",
			fields: fields{
				MediaSearchPort: &catalog.MediaQueriesInMemory{Medias: []catalog.InMemoryMedia{holidayMediaMovedToSummer}},
				HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{Scopes: []*aclcore.Scope{
					visitorAlbumPermission(pepper.UserId, holidays),
				}},
			},
			args:    args{user: pepper},
			want:    nil,
			wantErr: assert.NoError,
		},
		{
			name: "it should hide a liked media when the user only visits an album with the same name of another owner",
			fields: fields{
				MediaSearchPort: mediasLikedByPepper(),
				HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{Scopes: []*aclcore.Scope{
					visitorAlbumPermission(pepper.UserId, natashaHolidays),
				}},
			},
			args:    args{user: pepper},
			want:    nil,
			wantErr: assert.NoError,
		},
		{
			name: "it should return the liked medias of the owner of the user, without any scope",
			fields: fields{
				MediaSearchPort:   mediasLikedByPepper(),
				HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{},
			},
			args:    args{user: tony},
			want:    withAlbums(holidayMedia),
			wantErr: assert.NoError,
		},
		{
			name: "it should return the liked medias of an owner the user holds the main owner scope of",
			fields: fields{
				MediaSearchPort: mediasLikedByPepper(),
				HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{Scopes: []*aclcore.Scope{
					ownerPermission(pepper.UserId, tonyOwner),
				}},
			},
			args:    args{user: pepper},
			want:    withAlbums(summerMedia, holidayMedia),
			wantErr: assert.NoError,
		},
		{
			name: "it should restrict the liked medias to the owner requested",
			fields: fields{
				MediaSearchPort: mediasLikedByPepper(),
				HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{Scopes: []*aclcore.Scope{
					visitorAlbumPermission(pepper.UserId, holidays),
					visitorAlbumPermission(pepper.UserId, summer),
					visitorAlbumPermission(pepper.UserId, budapest),
				}},
			},
			args:    args{user: pepper, owner: &natashaOwner},
			want:    withAlbums(budapestMedia),
			wantErr: assert.NoError,
		},
		{
			name: "it should return nothing when the user liked no media",
			fields: fields{
				MediaSearchPort: &catalog.MediaQueriesInMemory{},
				HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{Scopes: []*aclcore.Scope{
					visitorAlbumPermission(pepper.UserId, holidays),
				}},
			},
			args:    args{user: pepper},
			want:    nil,
			wantErr: assert.NoError,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s := &SearchMediasCase{
				MediaSearchPort:   tt.fields.MediaSearchPort,
				HasPermissionPort: tt.fields.HasPermissionPort,
			}

			got, err := s.ListFavoriteMedias(context.Background(), tt.args.user, tt.args.owner)
			if !tt.wantErr(t, err) {
				return
			}
			assert.Equal(t, tt.want, got)
		})
	}
}

func TestSearchMediasCase_ListMediasByTag(t *testing.T) {
	tonyOwner := ownermodel.Owner("tony@stark.com")
	natashaOwner := ownermodel.Owner("natasha@romanoff.com")
	tony := usermodel.CurrentUser{UserId: "tony@stark.com", Owner: &tonyOwner}
	pepper := usermodel.CurrentUser{UserId: "pepper@stark.com"}

	peopleLuke, err := catalog.NewTag("people:luke")
	if err != nil {
		t.Fatal(err)
	}

	holidays := catalog.NewAlbumIdFromStrings(tonyOwner.Value(), "/2024-01_Holiday")
	budapest := catalog.NewAlbumIdFromStrings(natashaOwner.Value(), "/2024-03_Budapest")
	tonyMedia := taggedMedia("tony-media", holidays, peopleLuke)
	natashaMedia := taggedMedia("natasha-media", budapest, peopleLuke)

	mediasTaggedByTonyAndNatasha := func() *catalog.MediaQueriesInMemory {
		return &catalog.MediaQueriesInMemory{Medias: []catalog.InMemoryMedia{tonyMedia, natashaMedia}}
	}

	type fields struct {
		MediaSearchPort   MediaSearchPort
		HasPermissionPort HasPermissionPort
	}
	type args struct {
		user  usermodel.CurrentUser
		tag   catalog.Tag
		owner *ownermodel.Owner
	}
	tests := []struct {
		name    string
		fields  fields
		args    args
		want    []*catalog.MediaWithAlbum
		wantErr assert.ErrorAssertionFunc
	}{
		{
			name:    "it should return the medias of the owner of the user carrying the tag",
			fields:  fields{MediaSearchPort: mediasTaggedByTonyAndNatasha(), HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}},
			args:    args{user: tony, tag: peopleLuke},
			want:    withAlbums(tonyMedia),
			wantErr: assert.NoError,
		},
		{
			name:    "it should return the medias of the owner of the user when the search is restricted to them",
			fields:  fields{MediaSearchPort: mediasTaggedByTonyAndNatasha(), HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}},
			args:    args{user: tony, tag: peopleLuke, owner: &tonyOwner},
			want:    withAlbums(tonyMedia),
			wantErr: assert.NoError,
		},
		{
			name:    "it should return nothing when the search is restricted to another owner",
			fields:  fields{MediaSearchPort: mediasTaggedByTonyAndNatasha(), HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{}},
			args:    args{user: tony, tag: peopleLuke, owner: &natashaOwner},
			want:    nil,
			wantErr: assert.NoError,
		},
		{
			name: "it should return nothing to a user without owner, even a visitor of the album",
			fields: fields{
				MediaSearchPort: mediasTaggedByTonyAndNatasha(),
				HasPermissionPort: &aclcore.ScopeReadRepositoryInMemory{Scopes: []*aclcore.Scope{
					visitorAlbumPermission(pepper.UserId, holidays),
				}},
			},
			args:    args{user: pepper, tag: peopleLuke},
			want:    nil,
			wantErr: assert.NoError,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s := &SearchMediasCase{
				MediaSearchPort:   tt.fields.MediaSearchPort,
				HasPermissionPort: tt.fields.HasPermissionPort,
			}

			got, err := s.ListMediasByTag(context.Background(), tt.args.user, tt.args.tag, tt.args.owner)
			if !tt.wantErr(t, err) {
				return
			}
			assert.Equal(t, tt.want, got)
		})
	}
}

func likedMedia(id catalog.MediaId, albumId catalog.AlbumId, likedBy ...usermodel.UserId) catalog.InMemoryMedia {
	media := catalog.NewInMemoryMedia(id, albumId)
	media.FavoritedBy = likedBy
	return media
}

func taggedMedia(id catalog.MediaId, albumId catalog.AlbumId, tags ...catalog.Tag) catalog.InMemoryMedia {
	media := catalog.NewInMemoryMedia(id, albumId)
	media.Tags = tags
	return media
}

func withAlbums(medias ...catalog.InMemoryMedia) []*catalog.MediaWithAlbum {
	result := make([]*catalog.MediaWithAlbum, len(medias))
	for i, media := range medias {
		result[i] = &catalog.MediaWithAlbum{MediaMeta: media.MediaMeta, AlbumId: media.AlbumId}
	}
	return result
}
