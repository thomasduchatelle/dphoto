package pkg

import (
	"context"
	"slices"
	"testing"
	"time"

	"github.com/stretchr/testify/suite"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/pkgfactory"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

func TestMediaTaggingAcceptance(t *testing.T) {
	suite.Run(t, new(MediaTaggingTestSuite))
}

// MediaTaggingTestSuite drives the tags and the favorites of two owners, Tony and Natasha, through the services
// used by the REST API, on the local DynamoDB. Each Test<N>_ step builds on the previous ones.
type MediaTaggingTestSuite struct {
	suite.Suite
	tony       ownermodel.Owner
	natasha    ownermodel.Owner
	tonyAlbum  catalog.AlbumId
	tonyJan    catalog.MediaId
	tonyFeb    catalog.MediaId
	natashaJan catalog.MediaId
	peopleLuke catalog.Tag
	tatooine   catalog.Tag
}

func (s *MediaTaggingTestSuite) SetupSuite() {
	ctx := context.Background()
	s.Require().NoError(initForLocalstack(ctx))

	var err error
	s.tony, err = createRandomUser(ctx)
	s.Require().NoError(err)
	s.natasha, err = createRandomUser(ctx)
	s.Require().NoError(err)

	s.peopleLuke, err = catalog.NewTag("people:luke")
	s.Require().NoError(err)
	s.tatooine, err = catalog.NewTag("places:tatooine")
	s.Require().NoError(err)

	s.tonyAlbum, s.tonyJan, s.tonyFeb = s.givenAlbumWithTwoMedias(ctx, s.tony)
	_, s.natashaJan, _ = s.givenAlbumWithTwoMedias(ctx, s.natasha)
}

func (s *MediaTaggingTestSuite) givenAlbumWithTwoMedias(ctx context.Context, owner ownermodel.Owner) (catalog.AlbumId, catalog.MediaId, catalog.MediaId) {
	albumId, err := pkgfactory.Catalog().CreateAlbumCase(ctx).Create(ctx, catalog.CreateAlbumRequest{
		Owner: owner,
		Name:  "Winter 2026",
		Start: time.Date(2026, time.January, 1, 0, 0, 0, 0, time.UTC),
		End:   time.Date(2026, time.March, 1, 0, 0, 0, 0, time.UTC),
	})
	s.Require().NoError(err)

	jan := newMediaRequest(*albumId, "jan", time.Date(2026, time.January, 10, 0, 0, 0, 0, time.UTC))
	feb := newMediaRequest(*albumId, "feb", time.Date(2026, time.February, 10, 0, 0, 0, 0, time.UTC))
	s.Require().NoError(pkgfactory.InsertMediasCase(ctx).Insert(ctx, owner, []catalog.CreateMediaRequest{jan, feb}))

	return *albumId, jan.Id, feb.Id
}

func (s *MediaTaggingTestSuite) Test10_ownerTagsTheirMedias_andFindsThemByTag() {
	ctx := context.Background()
	tags := pkgfactory.TagServiceCase(ctx)

	s.Require().NoError(tags.AddTag(ctx, s.tony, s.tonyJan, s.peopleLuke))
	s.Require().NoError(tags.AddTag(ctx, s.tony, s.tonyJan, s.tatooine))
	s.Require().NoError(tags.AddTag(ctx, s.tony, s.tonyFeb, s.peopleLuke))

	s.Equal(map[catalog.MediaId][]string{
		s.tonyJan: {"people:luke", "places:tatooine"},
		s.tonyFeb: {"people:luke"},
	}, s.tagsOfAlbumMedias(ctx, s.tonyAlbum), "the medias of the album carry their tags")
	s.Equal([]catalog.MediaId{s.tonyFeb, s.tonyJan}, s.searchByTag(ctx, s.tony, s.peopleLuke), "the search returns the tagged medias, newest first")
	s.Equal([]catalog.Tag{s.peopleLuke, s.tatooine}, s.listTags(ctx, s.tony), "each tag is listed once, whatever the number of medias carrying it")
}

func (s *MediaTaggingTestSuite) Test20_anotherOwnerTagsWithTheSameTag_andOnlyFindsTheirOwnMedias() {
	ctx := context.Background()

	s.Require().NoError(pkgfactory.TagServiceCase(ctx).AddTag(ctx, s.natasha, s.natashaJan, s.peopleLuke))

	s.Equal([]catalog.MediaId{s.natashaJan}, s.searchByTag(ctx, s.natasha, s.peopleLuke), "Natasha doesn't find Tony's medias")
	s.Equal([]catalog.MediaId{s.tonyFeb, s.tonyJan}, s.searchByTag(ctx, s.tony, s.peopleLuke), "Tony doesn't find Natasha's medias")
	s.Equal([]catalog.Tag{s.peopleLuke}, s.listTags(ctx, s.natasha), "Natasha only lists her own tags")
}

func (s *MediaTaggingTestSuite) Test30_anotherOwnerCannotTagTheMediasOfTheOwner() {
	ctx := context.Background()

	err := pkgfactory.TagServiceCase(ctx).AddTag(ctx, s.natasha, s.tonyJan, s.peopleLuke)

	s.ErrorIs(err, catalog.MediaNotFoundError)
	s.Equal([]catalog.MediaId{s.natashaJan}, s.searchByTag(ctx, s.natasha, s.peopleLuke))
}

func (s *MediaTaggingTestSuite) Test40_ownerRemovesATag_andTheMediaIsNoLongerFound() {
	ctx := context.Background()

	s.Require().NoError(pkgfactory.TagServiceCase(ctx).RemoveTag(ctx, s.tony, s.tonyJan, s.peopleLuke))

	s.Equal([]catalog.MediaId{s.tonyFeb}, s.searchByTag(ctx, s.tony, s.peopleLuke))
	s.Equal(map[catalog.MediaId][]string{
		s.tonyJan: {"places:tatooine"},
		s.tonyFeb: {"people:luke"},
	}, s.tagsOfAlbumMedias(ctx, s.tonyAlbum), "the other tags of the media are kept")
	s.Equal([]catalog.Tag{s.peopleLuke, s.tatooine}, s.listTags(ctx, s.tony), "the tag is still listed while another media carries it")
}

func (s *MediaTaggingTestSuite) Test45_ownerRemovesATagFromItsLastMedia_andTheTagIsNoLongerListed() {
	ctx := context.Background()

	s.Require().NoError(pkgfactory.TagServiceCase(ctx).RemoveTag(ctx, s.tony, s.tonyJan, s.tatooine))

	s.Equal([]catalog.Tag{s.peopleLuke}, s.listTags(ctx, s.tony))
}

func (s *MediaTaggingTestSuite) Test46_ownerRenamesATag_andOnlyTheirMediasCarryTheNewTag() {
	ctx := context.Background()
	lukeSkywalker, err := catalog.NewTag("people:luke-skywalker")
	s.Require().NoError(err)

	renamed, err := pkgfactory.TagServiceCase(ctx).RenameTag(ctx, s.tony, s.peopleLuke, lukeSkywalker)
	s.Require().NoError(err)

	s.Equal(1, renamed)
	s.Equal(map[catalog.MediaId][]string{
		s.tonyFeb: {"people:luke-skywalker"},
	}, s.tagsOfAlbumMedias(ctx, s.tonyAlbum))
	s.Equal([]catalog.MediaId{s.tonyFeb}, s.searchByTag(ctx, s.tony, lukeSkywalker))
	s.Equal([]catalog.Tag{lukeSkywalker}, s.listTags(ctx, s.tony))
	s.Equal([]catalog.Tag{s.peopleLuke}, s.listTags(ctx, s.natasha), "Natasha's tag is not renamed")
}

func (s *MediaTaggingTestSuite) Test47_ownerDeletesATag_andTheTagIsNoLongerListed() {
	ctx := context.Background()
	lukeSkywalker, err := catalog.NewTag("people:luke-skywalker")
	s.Require().NoError(err)

	deleted, err := pkgfactory.TagServiceCase(ctx).DeleteTag(ctx, s.tony, lukeSkywalker)
	s.Require().NoError(err)

	s.Equal(1, deleted)
	s.Empty(s.tagsOfAlbumMedias(ctx, s.tonyAlbum))
	s.Empty(s.listTags(ctx, s.tony))
	s.Equal([]catalog.Tag{s.peopleLuke}, s.listTags(ctx, s.natasha), "Natasha's tag is not deleted")
}

func (s *MediaTaggingTestSuite) Test50_twoUsersLikeAMedia_andBothSeeWhoLikedIt() {
	ctx := context.Background()
	natashaUser := usermodel.CurrentUser{UserId: usermodel.NewUserId(s.natasha.Value()), Owner: &s.natasha}

	s.Require().NoError(pkgfactory.AclCatalogShare(ctx).ShareAlbumWith(ctx, s.tonyAlbum, natashaUser.UserId))
	s.Require().NoError(pkgfactory.AclCatalogAuthoriser(ctx).IsAuthorisedToViewMedia(ctx, natashaUser, s.tony, s.tonyFeb), "Natasha can view the medias of the shared album")

	favorites := pkgfactory.FavoriteServiceCase(ctx)
	s.Require().NoError(favorites.AddFavorite(ctx, s.tony, s.tonyFeb, usermodel.NewUserId(s.tony.Value())))
	s.Require().NoError(favorites.AddFavorite(ctx, s.tony, s.tonyFeb, natashaUser.UserId))

	s.Require().NoError(pkgfactory.AclCatalogAuthoriser(ctx).IsAuthorisedToListMedias(ctx, natashaUser, s.tonyAlbum), "Natasha can list the medias of the shared album")
	s.Equal(map[catalog.MediaId][]usermodel.UserId{
		s.tonyFeb: sortedUserIds(usermodel.NewUserId(s.tony.Value()), natashaUser.UserId),
	}, s.favoritedByOfAlbumMedias(ctx, s.tonyAlbum))
}

func (s *MediaTaggingTestSuite) Test60_aUserUnlikesAMedia_andTheOtherLikeIsKept() {
	ctx := context.Background()

	s.Require().NoError(pkgfactory.FavoriteServiceCase(ctx).RemoveFavorite(ctx, s.tony, s.tonyFeb, usermodel.NewUserId(s.natasha.Value())))

	s.Equal(map[catalog.MediaId][]usermodel.UserId{
		s.tonyFeb: {usermodel.NewUserId(s.tony.Value())},
	}, s.favoritedByOfAlbumMedias(ctx, s.tonyAlbum))
}

func (s *MediaTaggingTestSuite) Test70_aUserFindsTheMediasTheyLiked_acrossOwners() {
	ctx := context.Background()
	natashaUserId := usermodel.NewUserId(s.natasha.Value())

	favorites := pkgfactory.FavoriteServiceCase(ctx)
	s.Require().NoError(favorites.AddFavorite(ctx, s.tony, s.tonyFeb, natashaUserId))
	s.Require().NoError(favorites.AddFavorite(ctx, s.natasha, s.natashaJan, natashaUserId))

	s.Equal([]catalog.MediaId{s.tonyFeb, s.natashaJan}, s.searchFavorites(ctx, s.natasha), "Natasha finds her likes on her medias and on the medias shared with her, newest first")
	s.Equal([]catalog.MediaId{s.tonyFeb}, s.searchFavorites(ctx, s.tony), "Tony only finds his own likes")
}

func (s *MediaTaggingTestSuite) Test80_theLikesOfAMediaNoLongerShared_areHidden_untilItIsSharedAgain() {
	ctx := context.Background()
	natashaUserId := usermodel.NewUserId(s.natasha.Value())

	s.Require().NoError(pkgfactory.AclCatalogUnShare(ctx).StopSharingAlbum(s.tonyAlbum, natashaUserId))
	s.Equal([]catalog.MediaId{s.natashaJan}, s.searchFavorites(ctx, s.natasha), "the like is hidden once the album is no longer shared")

	s.Require().NoError(pkgfactory.AclCatalogShare(ctx).ShareAlbumWith(ctx, s.tonyAlbum, natashaUserId))
	s.Equal([]catalog.MediaId{s.tonyFeb, s.natashaJan}, s.searchFavorites(ctx, s.natasha), "the like reappears once the album is shared again")
}

func (s *MediaTaggingTestSuite) searchByTag(ctx context.Context, owner ownermodel.Owner, tag catalog.Tag) []catalog.MediaId {
	medias, err := pkgfactory.AclSearchMediasCase(ctx).ListMediasByTag(ctx, ownerUser(owner), tag, nil)
	s.Require().NoError(err)

	return mediaIds(medias)
}

func (s *MediaTaggingTestSuite) searchFavorites(ctx context.Context, owner ownermodel.Owner) []catalog.MediaId {
	medias, err := pkgfactory.AclSearchMediasCase(ctx).ListFavoriteMedias(ctx, ownerUser(owner), nil)
	s.Require().NoError(err)

	return mediaIds(medias)
}

func (s *MediaTaggingTestSuite) listTags(ctx context.Context, owner ownermodel.Owner) []catalog.Tag {
	tags, err := pkgfactory.TagServiceCase(ctx).ListTags(ctx, owner)
	s.Require().NoError(err)

	return tags
}

func ownerUser(owner ownermodel.Owner) usermodel.CurrentUser {
	return usermodel.CurrentUser{UserId: usermodel.NewUserId(owner.Value()), Owner: &owner}
}

func mediaIds(medias []*catalog.MediaWithAlbum) []catalog.MediaId {
	ids := make([]catalog.MediaId, len(medias))
	for i, media := range medias {
		ids[i] = media.Id
	}
	return ids
}

func (s *MediaTaggingTestSuite) tagsOfAlbumMedias(ctx context.Context, albumId catalog.AlbumId) map[catalog.MediaId][]string {
	medias, err := pkgfactory.CatalogMediaQueries(ctx).ListMedias(ctx, albumId)
	s.Require().NoError(err)

	tags := make(map[catalog.MediaId][]string)
	for _, media := range medias {
		if len(media.Tags) > 0 {
			values := make([]string, len(media.Tags))
			for i, tag := range media.Tags {
				values[i] = tag.String()
			}
			slices.Sort(values)
			tags[media.Id] = values
		}
	}
	return tags
}

func (s *MediaTaggingTestSuite) favoritedByOfAlbumMedias(ctx context.Context, albumId catalog.AlbumId) map[catalog.MediaId][]usermodel.UserId {
	medias, err := pkgfactory.CatalogMediaQueries(ctx).ListMedias(ctx, albumId)
	s.Require().NoError(err)

	favoritedBy := make(map[catalog.MediaId][]usermodel.UserId)
	for _, media := range medias {
		if len(media.FavoritedBy) > 0 {
			favoritedBy[media.Id] = sortedUserIds(media.FavoritedBy...)
		}
	}
	return favoritedBy
}

func sortedUserIds(userIds ...usermodel.UserId) []usermodel.UserId {
	sorted := slices.Clone(userIds)
	slices.Sort(sorted)
	return sorted
}
