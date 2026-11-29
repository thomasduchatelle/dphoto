package catalogdynamo

import (
	"context"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/attributevalue"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/thomasduchatelle/dphoto/pkg/awssupport/dynamotestutils"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

var (
	favoriteOwner     = ownermodel.Owner("tony@stark.com")
	favoriteAlbum     = catalog.NewAlbumIdFromStrings("tony@stark.com", "/2024-01_Holiday")
	favoriteSignature = catalog.MediaSignature{SignatureSha256: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", SignatureSize: 10}
	favoriteMediaId   = mustGenerateMediaId(catalog.GenerateMediaId(favoriteSignature))
	favoriteMediaDate = time.Date(2024, 1, 2, 10, 0, 0, 0, time.UTC)
	pepper            = usermodel.UserId("pepper@stark.com")
	peter             = usermodel.UserId("peter@parker.com")
)

// favoriteIndexItem is the projection of a FAVORITE# sibling that matters to the MediaByTagIndex.
type favoriteIndexItem struct {
	SK           string
	MediaByTagPK string
	MediaByTagSK string
}

func favoriteIndexItemOf(userId usermodel.UserId) favoriteIndexItem {
	return favoriteIndexItem{
		SK:           "FAVORITE#" + userId.Value(),
		MediaByTagPK: "FAVORITE#" + userId.Value(),
		MediaByTagSK: "MEDIA#2024-01-02T10:00:00#" + string(favoriteMediaId),
	}
}

// favoritedMediaContent is the content of the table for the media of favoriteAlbum, liked by the users.
func favoritedMediaContent(userIds ...usermodel.UserId) []map[string]types.AttributeValue {
	media, err := marshalMedia(favoriteOwner, &catalog.CreateMediaRequest{
		Id:         favoriteMediaId,
		Signature:  favoriteSignature,
		FolderName: favoriteAlbum.FolderName,
		Filename:   "jan.jpg",
		Type:       catalog.MediaTypeImage,
		Details:    catalog.MediaDetails{DateTime: favoriteMediaDate},
	})
	if err != nil {
		panic(err)
	}

	content := []map[string]types.AttributeValue{media}
	if len(userIds) > 0 {
		favoritedBy := make([]string, len(userIds))
		for i, userId := range userIds {
			favoritedBy[i] = userId.Value()

			sibling, err := marshalFavorite(favoriteOwner, favoriteMediaId, favoriteMediaDate, userId, int64(i+1))
			if err != nil {
				panic(err)
			}
			content = append(content, sibling)
		}
		media["FavoritedBy"] = &types.AttributeValueMemberSS{Value: favoritedBy}
		media["IndexVersion"] = &types.AttributeValueMemberN{Value: "10"}
	}
	return content
}

func TestRepository_AddFavorite(t *testing.T) {
	dyn := dynamotestutils.NewTestContext(context.Background(), t)

	type args struct {
		owner   ownermodel.Owner
		mediaId catalog.MediaId
		userId  usermodel.UserId
	}
	tests := []struct {
		name                  string
		before                []map[string]types.AttributeValue
		args                  args
		expectFavoritedBy     map[catalog.MediaId][]usermodel.UserId
		expectFavoriteIndexes []favoriteIndexItem
		wantErr               assert.ErrorAssertionFunc
	}{
		{
			name:                  "it should store the like on the media, loaded with the medias of the album, and index it under the user",
			before:                favoritedMediaContent(),
			args:                  args{owner: favoriteOwner, mediaId: favoriteMediaId, userId: pepper},
			expectFavoritedBy:     map[catalog.MediaId][]usermodel.UserId{favoriteMediaId: {pepper}},
			expectFavoriteIndexes: []favoriteIndexItem{favoriteIndexItemOf(pepper)},
			wantErr:               assert.NoError,
		},
		{
			name:                  "it should keep the likes of the other users",
			before:                favoritedMediaContent(peter),
			args:                  args{owner: favoriteOwner, mediaId: favoriteMediaId, userId: pepper},
			expectFavoritedBy:     map[catalog.MediaId][]usermodel.UserId{favoriteMediaId: {pepper, peter}},
			expectFavoriteIndexes: []favoriteIndexItem{favoriteIndexItemOf(pepper), favoriteIndexItemOf(peter)},
			wantErr:               assert.NoError,
		},
		{
			name:                  "it should be idempotent when the user already liked the media",
			before:                favoritedMediaContent(pepper),
			args:                  args{owner: favoriteOwner, mediaId: favoriteMediaId, userId: pepper},
			expectFavoritedBy:     map[catalog.MediaId][]usermodel.UserId{favoriteMediaId: {pepper}},
			expectFavoriteIndexes: []favoriteIndexItem{favoriteIndexItemOf(pepper)},
			wantErr:               assert.NoError,
		},
		{
			name:                  "it should reject the like of a media the owner does not have",
			before:                nil,
			args:                  args{owner: favoriteOwner, mediaId: favoriteMediaId, userId: pepper},
			expectFavoritedBy:     map[catalog.MediaId][]usermodel.UserId{},
			expectFavoriteIndexes: nil,
			wantErr: func(t assert.TestingT, err error, i ...interface{}) bool {
				return assert.ErrorIs(t, err, catalog.MediaNotFoundError, i...)
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			dyn := dyn.Subtest(t)
			require.NoError(t, dyn.WithDbContent(dyn.Ctx, tt.before))
			r := &Repository{client: dyn.Client, table: dyn.Table}

			err := r.AddFavorite(context.Background(), tt.args.owner, tt.args.mediaId, tt.args.userId)
			tt.wantErr(t, err)

			assert.Equal(t, tt.expectFavoritedBy, favoritedByOfAlbumMedias(t, r))
			assert.Equal(t, tt.expectFavoriteIndexes, favoriteIndexItems(t, dyn))
		})
	}
}

func TestRepository_RemoveFavorite(t *testing.T) {
	dyn := dynamotestutils.NewTestContext(context.Background(), t)

	type args struct {
		owner   ownermodel.Owner
		mediaId catalog.MediaId
		userId  usermodel.UserId
	}
	tests := []struct {
		name                  string
		before                []map[string]types.AttributeValue
		args                  args
		expectFavoritedBy     map[catalog.MediaId][]usermodel.UserId
		expectFavoriteIndexes []favoriteIndexItem
		wantErr               assert.ErrorAssertionFunc
	}{
		{
			name:                  "it should remove the like of the user and keep the likes of the other users",
			before:                favoritedMediaContent(pepper, peter),
			args:                  args{owner: favoriteOwner, mediaId: favoriteMediaId, userId: pepper},
			expectFavoritedBy:     map[catalog.MediaId][]usermodel.UserId{favoriteMediaId: {peter}},
			expectFavoriteIndexes: []favoriteIndexItem{favoriteIndexItemOf(peter)},
			wantErr:               assert.NoError,
		},
		{
			name:                  "it should be idempotent when the user did not like the media",
			before:                favoritedMediaContent(peter),
			args:                  args{owner: favoriteOwner, mediaId: favoriteMediaId, userId: pepper},
			expectFavoritedBy:     map[catalog.MediaId][]usermodel.UserId{favoriteMediaId: {peter}},
			expectFavoriteIndexes: []favoriteIndexItem{favoriteIndexItemOf(peter)},
			wantErr:               assert.NoError,
		},
		{
			name:                  "it should succeed when the media does not exist",
			before:                nil,
			args:                  args{owner: favoriteOwner, mediaId: favoriteMediaId, userId: pepper},
			expectFavoritedBy:     map[catalog.MediaId][]usermodel.UserId{},
			expectFavoriteIndexes: nil,
			wantErr:               assert.NoError,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			dyn := dyn.Subtest(t)
			require.NoError(t, dyn.WithDbContent(dyn.Ctx, tt.before))
			r := &Repository{client: dyn.Client, table: dyn.Table}

			err := r.RemoveFavorite(context.Background(), tt.args.owner, tt.args.mediaId, tt.args.userId)
			tt.wantErr(t, err)

			assert.Equal(t, tt.expectFavoritedBy, favoritedByOfAlbumMedias(t, r))
			assert.Equal(t, tt.expectFavoriteIndexes, favoriteIndexItems(t, dyn))
		})
	}
}

func TestRepository_AddFavorite_concurrentLikesOfSeveralUsersAllPersist(t *testing.T) {
	dyn := dynamotestutils.NewTestContext(context.Background(), t)
	require.NoError(t, dyn.WithDbContent(dyn.Ctx, favoritedMediaContent()))
	r := &Repository{client: dyn.Client, table: dyn.Table}

	userIds := []usermodel.UserId{pepper, peter, "bruce@wayne.com", "clark@kent.com"}
	start := make(chan struct{})
	errs := make([]error, len(userIds))
	var wg sync.WaitGroup
	for i, userId := range userIds {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			errs[i] = r.AddFavorite(context.Background(), favoriteOwner, favoriteMediaId, userId)
		}()
	}
	close(start)
	wg.Wait()

	for _, err := range errs {
		require.NoError(t, err)
	}
	assert.Equal(t, map[catalog.MediaId][]usermodel.UserId{favoriteMediaId: {"bruce@wayne.com", "clark@kent.com", pepper, peter}}, favoritedByOfAlbumMedias(t, r))
	assert.Len(t, favoriteIndexItems(t, dyn), len(userIds))
}

func favoritedByOfAlbumMedias(t *testing.T, r *Repository) map[catalog.MediaId][]usermodel.UserId {
	medias, err := r.FindMedias(context.Background(), catalog.NewFindMediaRequest(favoriteAlbum.Owner).WithAlbum(favoriteAlbum.FolderName))
	require.NoError(t, err)

	favoritedBy := make(map[catalog.MediaId][]usermodel.UserId)
	for _, media := range medias {
		if len(media.FavoritedBy) > 0 {
			userIds := slices.Clone(media.FavoritedBy)
			slices.Sort(userIds)
			favoritedBy[media.Id] = userIds
		}
	}
	return favoritedBy
}

func favoriteIndexItems(t *testing.T, dyn *dynamotestutils.DynamodbTestContext) []favoriteIndexItem {
	items, err := dyn.Got(dyn.Ctx)
	require.NoError(t, err)

	var favorites []favoriteIndexItem
	for _, item := range items {
		var record favoriteIndexItem
		require.NoError(t, attributevalue.UnmarshalMap(item, &record))
		if strings.HasPrefix(record.SK, "FAVORITE#") {
			favorites = append(favorites, record)
		}
	}
	return favorites
}

func TestRepository_FindFavoriteMedias(t *testing.T) {
	dyn := dynamotestutils.NewTestContext(context.Background(), t)

	natashaAlbum := catalog.NewAlbumIdFromStrings("natasha@romanoff.com", "/2024-03_Budapest")
	natashaMedia := tagTestMedia(natashaAlbum, "dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd", "mar.jpg", time.Date(2024, 3, 2, 10, 0, 0, 0, time.UTC))

	type args struct {
		userId usermodel.UserId
	}
	tests := []struct {
		name    string
		before  []map[string]types.AttributeValue
		args    args
		want    []*catalog.MediaWithAlbum
		wantErr assert.ErrorAssertionFunc
	}{
		{
			name: "it should return the medias liked by the user, across owners and albums, newest first, with their album and all their likes",
			before: slices.Concat(
				likedMediaContent(tagHolidays, janMedia, pepper),
				likedMediaContent(tagSummer, julMedia, pepper, peter),
				likedMediaContent(natashaAlbum, natashaMedia, pepper),
			),
			args: args{userId: pepper},
			want: []*catalog.MediaWithAlbum{
				likedMediaWithAlbum(tagSummer, julMedia, pepper, peter),
				likedMediaWithAlbum(natashaAlbum, natashaMedia, pepper),
				likedMediaWithAlbum(tagHolidays, janMedia, pepper),
			},
			wantErr: assert.NoError,
		},
		{
			name: "it should not return the medias liked only by other users",
			before: slices.Concat(
				likedMediaContent(tagHolidays, janMedia, peter),
				likedMediaContent(tagSummer, julMedia, pepper),
			),
			args:    args{userId: peter},
			want:    []*catalog.MediaWithAlbum{likedMediaWithAlbum(tagHolidays, janMedia, peter)},
			wantErr: assert.NoError,
		},
		{
			name: "it should drop a media no longer liked by the user, when its index item has been left behind",
			before: slices.Concat(
				likedMediaContent(tagHolidays, janMedia, pepper),
				likedMediaContent(tagSummer, julMedia, peter),
				[]map[string]types.AttributeValue{likeSibling(tagOwner, julMedia, pepper)},
			),
			args:    args{userId: pepper},
			want:    []*catalog.MediaWithAlbum{likedMediaWithAlbum(tagHolidays, janMedia, pepper)},
			wantErr: assert.NoError,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			dyn := dyn.Subtest(t)
			require.NoError(t, dyn.WithDbContent(dyn.Ctx, tt.before))
			r := &Repository{client: dyn.Client, table: dyn.Table}

			got, err := r.FindFavoriteMedias(context.Background(), tt.args.userId)
			if !tt.wantErr(t, err) {
				return
			}

			for _, media := range got {
				slices.Sort(media.FavoritedBy)
			}
			assert.Equal(t, tt.want, got)
		})
	}
}

// likedMediaContent is the content of the table for a media of the album liked by the users: its #METADATA row and one
// FAVORITE# sibling per user.
func likedMediaContent(albumId catalog.AlbumId, media catalog.CreateMediaRequest, userIds ...usermodel.UserId) []map[string]types.AttributeValue {
	item, err := marshalMedia(albumId.Owner, &media)
	if err != nil {
		panic(err)
	}

	favoritedBy := make([]string, len(userIds))
	content := []map[string]types.AttributeValue{item}
	for i, userId := range userIds {
		favoritedBy[i] = userId.Value()
		content = append(content, likeSibling(albumId.Owner, media, userId))
	}
	item["FavoritedBy"] = &types.AttributeValueMemberSS{Value: favoritedBy}
	item["IndexVersion"] = &types.AttributeValueMemberN{Value: "10"}
	return content
}

func likeSibling(owner ownermodel.Owner, media catalog.CreateMediaRequest, userId usermodel.UserId) map[string]types.AttributeValue {
	item, err := marshalFavorite(owner, media.Id, media.Details.DateTime, userId, 1)
	if err != nil {
		panic(err)
	}
	return item
}

func likedMediaWithAlbum(albumId catalog.AlbumId, media catalog.CreateMediaRequest, sortedUserIds ...usermodel.UserId) *catalog.MediaWithAlbum {
	liked := mediaWithAlbum(albumId, media)
	liked.FavoritedBy = sortedUserIds
	return liked
}
