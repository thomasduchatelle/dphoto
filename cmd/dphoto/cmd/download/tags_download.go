package download

import (
	"context"

	"github.com/thomasduchatelle/dphoto/pkg/catalog"
)

// OrphansConfirmation decides if the orphans are deleted: from the user, or from the command line flags.
type OrphansConfirmation func(orphans []string) bool

// TagsDownload orchestrates the download of the tagged medias: the medias are found in the catalog, the target
// directory is scanned, the missing medias are downloaded, and the files no longer tagged are deleted once confirmed.
type TagsDownload struct {
	MediaFinder     *MediaFinder
	LocalScanner    *LocalScanner
	MediaDownloader *MediaDownloader
	Housekeeper     *Housekeeper
	ConfirmDeletion OrphansConfirmation
	Listener        Listener
}

func (t *TagsDownload) Download(ctx context.Context, request Request) (Report, error) {
	var tag *catalog.Tag
	folder := ""
	if request.RawTag != "" {
		parsed, err := catalog.NewTag(request.RawTag)
		if err != nil {
			return Report{}, err
		}
		tag = &parsed
		folder = TagFolder(parsed)
	}

	medias, err := t.MediaFinder.Find(ctx, request.Owner, tag)
	if err != nil {
		return Report{}, err
	}
	fileCount := 0
	for _, media := range medias {
		fileCount += len(media.Paths)
	}
	t.Listener.OnMediasFound(len(medias), fileCount)

	localFiles, err := t.LocalScanner.Scan(ctx, request.TargetDir, folder)
	if err != nil {
		return Report{}, err
	}
	t.Listener.OnLocalFilesScanned(len(localFiles))

	var report Report
	report.Medias, report.Orphans = t.MediaDownloader.Download(request.Owner, request.TargetDir, medias, localFiles)

	if len(report.Orphans) > 0 && t.ConfirmDeletion(report.Orphans) {
		report.Deleted, err = t.Housekeeper.DeleteOrphans(request.TargetDir, report.Orphans)
	}
	return report, err
}
