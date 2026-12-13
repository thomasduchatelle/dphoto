package catalog

import (
	"context"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/usermodel"
)

type MediaReadRepository interface {
	FindMedias(ctx context.Context, request *FindMediaRequest) (medias []*MediaMeta, err error)
	FindMediaCurrentAlbum(ctx context.Context, owner ownermodel.Owner, mediaId MediaId) (id *AlbumId, err error)
}

// MediaSearchRepository finds the medias across albums, through the tags and the favorites indexed on them.
type MediaSearchRepository interface {
	// FindMediasByTag returns every media of the owner carrying the tag, across albums, newest first.
	FindMediasByTag(ctx context.Context, owner ownermodel.Owner, tag Tag) ([]*MediaWithAlbum, error)
	// FindTaggedMedias returns every media of the owner carrying at least one tag, across albums, newest first.
	FindTaggedMedias(ctx context.Context, owner ownermodel.Owner) ([]*MediaWithAlbum, error)
	// FindFavoriteMedias returns every media liked by the user, across owners and albums, newest first.
	FindFavoriteMedias(ctx context.Context, userId usermodel.UserId) ([]*MediaWithAlbum, error)
}

type MediaQueries struct {
	MediaReadRepository   MediaReadRepository
	MediaSearchRepository MediaSearchRepository
}

func (q *MediaQueries) ListMedias(ctx context.Context, albumId AlbumId) ([]*MediaMeta, error) {
	return q.MediaReadRepository.FindMedias(ctx, NewFindMediaRequest(albumId.Owner).WithAlbum(albumId.FolderName))
}

// FindMediaOwnership returns the folderName containing the media, or AlbumNotFoundErr.
func (q *MediaQueries) FindMediaOwnership(ctx context.Context, owner ownermodel.Owner, mediaId MediaId) (*AlbumId, error) {
	return q.MediaReadRepository.FindMediaCurrentAlbum(ctx, owner, mediaId)
}

// ListMediasByTag returns every media of the owner carrying the tag, across albums, newest first.
func (q *MediaQueries) ListMediasByTag(ctx context.Context, owner ownermodel.Owner, tag Tag) ([]*MediaWithAlbum, error) {
	return q.MediaSearchRepository.FindMediasByTag(ctx, owner, tag)
}

// ListTaggedMedias returns every media of the owner carrying at least one tag, across albums, newest first.
func (q *MediaQueries) ListTaggedMedias(ctx context.Context, owner ownermodel.Owner) ([]*MediaWithAlbum, error) {
	return q.MediaSearchRepository.FindTaggedMedias(ctx, owner)
}

// ListFavoriteMedias returns every media liked by the user, newest first, whether the user can still view them or not.
func (q *MediaQueries) ListFavoriteMedias(ctx context.Context, userId usermodel.UserId) ([]*MediaWithAlbum, error) {
	return q.MediaSearchRepository.FindFavoriteMedias(ctx, userId)
}
