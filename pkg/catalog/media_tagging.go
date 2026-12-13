package catalog

import (
	"context"
	"slices"
	"sync"

	"github.com/pkg/errors"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

const untagConcurrency = 10

// TagRepository persists a media's tags. The media's #METADATA row
// holds the tag list as the source of truth ; a sibling index item per tag feeds the
// medias-by-tag GSI. Writes are keyed by owner and media id, so the repository rejects a
// media that is not owned by the owner (MediaNotFoundError) and no album lookup is needed.
type TagRepository interface {
	// AddTag attaches the tag to the owner's media and reconciles the index ; it is idempotent
	// (adding twice is a no-op). It returns MediaNotFoundError if the media is not owned.
	AddTag(ctx context.Context, owner ownermodel.Owner, mediaId MediaId, tag Tag) error
	// RemoveTag detaches the tag from the owner's media and reconciles the index ; it is
	// idempotent (removing an absent tag succeeds).
	RemoveTag(ctx context.Context, owner ownermodel.Owner, mediaId MediaId, tag Tag) error
	// FindTags returns the distinct tags carried by at least one media of the owner, ordered by name.
	FindTags(ctx context.Context, owner ownermodel.Owner) ([]Tag, error)
	// FindMediasIndexedByTag returns the medias of the owner indexed under the tag, including the ones no longer
	// carrying it because a removal was interrupted: removing the tag again cleans their index.
	FindMediasIndexedByTag(ctx context.Context, owner ownermodel.Owner, tag Tag) ([]*MediaWithAlbum, error)
}

// TagService adds and removes tags on medias. Writes are owner-only:
// the repository stores tags on the media partition keyed by owner, so tagging a media that
// is not owned by the owner is rejected.
type TagService struct {
	TagRepository TagRepository
}

func NewTagService(tagRepository TagRepository) *TagService {
	return &TagService{
		TagRepository: tagRepository,
	}
}

// AddTag attaches the tag to the media owned by owner. It is idempotent.
func (s *TagService) AddTag(ctx context.Context, owner ownermodel.Owner, mediaId MediaId, tag Tag) error {
	return s.TagRepository.AddTag(ctx, owner, mediaId, tag)
}

// RemoveTag detaches the tag from the media owned by owner. It is idempotent.
func (s *TagService) RemoveTag(ctx context.Context, owner ownermodel.Owner, mediaId MediaId, tag Tag) error {
	return s.TagRepository.RemoveTag(ctx, owner, mediaId, tag)
}

// ListTags returns the distinct tags used by the owner, ordered by name so they are grouped by namespace.
func (s *TagService) ListTags(ctx context.Context, owner ownermodel.Owner) ([]Tag, error) {
	return s.TagRepository.FindTags(ctx, owner)
}

// RenameTag replaces the tag on every media of the owner carrying it, merging it into the new tag when it is already
// used. The new tag is added before the old one is removed: an interrupted rename leaves medias with both tags, or with
// a stale index of the old tag (see ADR-0006), and running it again completes it. It returns the number of medias renamed.
func (s *TagService) RenameTag(ctx context.Context, owner ownermodel.Owner, from, to Tag) (int, error) {
	if from == to {
		return 0, errors.Wrapf(RenameTagToItselfError, "cannot rename %s", from)
	}

	return s.untagIndexedMedias(ctx, owner, from, func(ctx context.Context, media *MediaWithAlbum) error {
		if slices.Contains(media.Tags, from) {
			if err := s.TagRepository.AddTag(ctx, owner, media.Id, to); err != nil {
				return err
			}
		}
		return s.TagRepository.RemoveTag(ctx, owner, media.Id, from)
	})
}

// DeleteTag removes the tag from every media of the owner carrying it, the medias are kept. Running it again completes
// an interrupted deletion. It returns the number of medias untagged.
func (s *TagService) DeleteTag(ctx context.Context, owner ownermodel.Owner, tag Tag) (int, error) {
	return s.untagIndexedMedias(ctx, owner, tag, func(ctx context.Context, media *MediaWithAlbum) error {
		return s.TagRepository.RemoveTag(ctx, owner, media.Id, tag)
	})
}

func (s *TagService) untagIndexedMedias(ctx context.Context, owner ownermodel.Owner, tag Tag, untag func(ctx context.Context, media *MediaWithAlbum) error) (int, error) {
	medias, err := s.TagRepository.FindMediasIndexedByTag(ctx, owner, tag)
	if err != nil {
		return 0, errors.Wrapf(err, "failed to find the medias tagged %s", tag)
	}

	var (
		wg       sync.WaitGroup
		mutex    sync.Mutex
		untagged int
		failed   int
		firstErr error
	)
	slots := make(chan struct{}, untagConcurrency)
	for _, media := range medias {
		slots <- struct{}{}
		wg.Add(1)
		go func(media *MediaWithAlbum) {
			defer wg.Done()
			defer func() { <-slots }()

			err := untag(ctx, media)

			mutex.Lock()
			defer mutex.Unlock()
			switch {
			case err != nil:
				failed++
				if firstErr == nil {
					firstErr = errors.Wrapf(err, "failed to update the tags of media %s", media.Id)
				}
			case slices.Contains(media.Tags, tag):
				untagged++
			}
		}(media)
	}
	wg.Wait()

	if firstErr != nil {
		return untagged, errors.Wrapf(firstErr, "%d medias tagged %s were not updated", failed, tag)
	}
	return untagged, nil
}
