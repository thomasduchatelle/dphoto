package catalog

import (
	"context"
	"slices"

	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

type InMemoryMedia struct {
	MediaMeta
	AlbumId AlbumId
}

func NewInMemoryMedia(id MediaId, albumId AlbumId) InMemoryMedia {
	return InMemoryMedia{
		MediaMeta: MediaMeta{
			Id: id,
		},
		AlbumId: albumId,
	}
}

// MediaQueriesInMemory is a copy of MediaQueries with an in-memory implementation
type MediaQueriesInMemory struct {
	Medias []InMemoryMedia
}

func (q *MediaQueriesInMemory) ListMedias(ctx context.Context, albumId AlbumId) ([]*MediaMeta, error) {
	var medias []*MediaMeta
	for _, media := range q.Medias {
		if media.AlbumId == albumId {
			medias = append(medias, &media.MediaMeta)
		}
	}

	return medias, nil
}

// FindMediaOwnership returns the folderName containing the media, or AlbumNotFoundErr.
func (q *MediaQueriesInMemory) FindMediaOwnership(ctx context.Context, owner ownermodel.Owner, mediaId MediaId) (*AlbumId, error) {
	for _, media := range q.Medias {
		if media.Id == mediaId {
			return &media.AlbumId, nil
		}
	}

	return nil, MediaNotFoundError
}

// ListMediasByTag returns the medias of the owner carrying the tag, in the order they are stored.
func (q *MediaQueriesInMemory) ListMediasByTag(ctx context.Context, owner ownermodel.Owner, tag Tag) ([]*MediaWithAlbum, error) {
	var medias []*MediaWithAlbum
	for _, media := range q.Medias {
		if media.AlbumId.Owner == owner && slices.Contains(media.Tags, tag) {
			medias = append(medias, &MediaWithAlbum{MediaMeta: media.MediaMeta, AlbumId: media.AlbumId})
		}
	}

	return medias, nil
}

// ListTaggedMedias returns the medias of the owner carrying at least one tag, in the order they are stored.
func (q *MediaQueriesInMemory) ListTaggedMedias(ctx context.Context, owner ownermodel.Owner) ([]*MediaWithAlbum, error) {
	var medias []*MediaWithAlbum
	for _, media := range q.Medias {
		if media.AlbumId.Owner == owner && len(media.Tags) > 0 {
			medias = append(medias, &MediaWithAlbum{MediaMeta: media.MediaMeta, AlbumId: media.AlbumId})
		}
	}

	return medias, nil
}

// ListFavoriteMedias returns the medias liked by the user, in the order they are stored.
func (q *MediaQueriesInMemory) ListFavoriteMedias(ctx context.Context, userId usermodel.UserId) ([]*MediaWithAlbum, error) {
	var medias []*MediaWithAlbum
	for _, media := range q.Medias {
		if slices.Contains(media.FavoritedBy, userId) {
			medias = append(medias, &MediaWithAlbum{MediaMeta: media.MediaMeta, AlbumId: media.AlbumId})
		}
	}

	return medias, nil
}
