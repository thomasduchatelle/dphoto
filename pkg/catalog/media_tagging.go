package catalog

import (
	"context"

	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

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
