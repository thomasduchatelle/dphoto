package download

import (
	"context"
	"fmt"
	"path"
	"slices"
	"strings"

	"github.com/pkg/errors"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

const dateFormatInFilename = "2006-01-02_15-04-05"

type TaggedMediaQueries interface {
	ListMediasByTag(ctx context.Context, owner ownermodel.Owner, tag catalog.Tag) ([]*catalog.MediaWithAlbum, error)
	ListTaggedMedias(ctx context.Context, owner ownermodel.Owner) ([]*catalog.MediaWithAlbum, error)
}

// MediaFinder lists the tagged medias of the owner, and the path of each of them in the folder of its tags.
type MediaFinder struct {
	TaggedMediaQueries TaggedMediaQueries
}

// Find returns every tagged media, in the folders of all its tags ; or, when the tag is not nil, the medias carrying it
// in its folder only.
func (f *MediaFinder) Find(ctx context.Context, owner ownermodel.Owner, tag *catalog.Tag) ([]MediaToDownload, error) {
	var medias []*catalog.MediaWithAlbum
	var err error
	if tag != nil {
		medias, err = f.TaggedMediaQueries.ListMediasByTag(ctx, owner, *tag)
	} else {
		medias, err = f.TaggedMediaQueries.ListTaggedMedias(ctx, owner)
	}
	if err != nil {
		return nil, errors.Wrapf(err, "failed to list the tagged medias of %s", owner)
	}

	toDownload := make([]MediaToDownload, 0, len(medias))
	for _, media := range medias {
		tags := media.Tags
		if tag != nil {
			tags = []catalog.Tag{*tag}
		}

		filename := targetFilename(media)
		paths := make([]string, 0, len(tags))
		for _, mediaTag := range tags {
			paths = append(paths, path.Join(TagFolder(mediaTag), filename))
		}
		slices.Sort(paths)

		toDownload = append(toDownload, MediaToDownload{
			MediaId:   media.Id,
			Signature: media.Signature,
			Paths:     paths,
		})
	}

	return toDownload, nil
}

func targetFilename(media *catalog.MediaWithAlbum) string {
	signature := media.Signature.SignatureSha256
	if len(signature) > 8 {
		signature = signature[:8]
	}

	return fmt.Sprintf("%s_%s%s", media.Details.DateTime.Format(dateFormatInFilename), signature, strings.ToLower(path.Ext(media.Filename)))
}
