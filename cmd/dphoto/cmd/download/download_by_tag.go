package download

import (
	"context"
	"fmt"
	"io"
	"os"
	"path"
	"path/filepath"
	"strings"

	"github.com/pkg/errors"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

const (
	dateFormatInFilename = "2006-01-02_15-04-05"
	tempFilePrefix       = ".dphoto-download-"
)

type MediasByTagFinder interface {
	ListMediasByTag(ctx context.Context, owner ownermodel.Owner, tag catalog.Tag) ([]*catalog.MediaWithAlbum, error)
}

type OriginalReader func(owner, mediaId string) (io.ReadCloser, error)

type Listener interface {
	OnMediasFound(count int)
	OnMediaProcessed(result MediaResult)
}

type Status string

const (
	StatusDownloaded Status = "DOWNLOADED"
	StatusSkipped    Status = "SKIPPED"
	StatusFailed     Status = "FAILED"
)

type MediaResult struct {
	MediaId  catalog.MediaId
	Filename string
	Status   Status
	Err      error
}

type Report []MediaResult

func (r Report) Count(status Status) int {
	count := 0
	for _, result := range r {
		if result.Status == status {
			count++
		}
	}
	return count
}

func (r Report) Failures() []MediaResult {
	var failures []MediaResult
	for _, result := range r {
		if result.Status == StatusFailed {
			failures = append(failures, result)
		}
	}
	return failures
}

type DownloadByTag struct {
	MediasByTagFinder MediasByTagFinder
	OriginalReader    OriginalReader
	Listener          Listener
}

func (d *DownloadByTag) Download(ctx context.Context, owner ownermodel.Owner, rawTag string, targetDir string) (Report, error) {
	tag, err := catalog.NewTag(rawTag)
	if err != nil {
		return nil, err
	}

	medias, err := d.MediasByTagFinder.ListMediasByTag(ctx, owner, tag)
	if err != nil {
		return nil, errors.Wrapf(err, "failed to list the medias tagged %s", tag)
	}

	d.Listener.OnMediasFound(len(medias))
	if len(medias) == 0 {
		return nil, nil
	}

	err = os.MkdirAll(targetDir, 0755)
	if err != nil {
		return nil, errors.Wrapf(err, "failed to create the target directory %s", targetDir)
	}

	err = removeTempFilesOfInterruptedRuns(targetDir)
	if err != nil {
		return nil, err
	}

	report := make(Report, 0, len(medias))
	for _, media := range medias {
		result := d.downloadMedia(owner, media, targetDir)
		d.Listener.OnMediaProcessed(result)
		report = append(report, result)
	}

	return report, nil
}

func (d *DownloadByTag) downloadMedia(owner ownermodel.Owner, media *catalog.MediaWithAlbum, targetDir string) MediaResult {
	result := MediaResult{
		MediaId:  media.Id,
		Filename: targetFilename(media),
	}

	target := filepath.Join(targetDir, result.Filename)
	if isAlreadyDownloaded(target, media) {
		result.Status = StatusSkipped
		return result
	}

	result.Err = d.writeOriginal(owner, media.Id, target)
	result.Status = StatusDownloaded
	if result.Err != nil {
		result.Status = StatusFailed
	}
	return result
}

func isAlreadyDownloaded(target string, media *catalog.MediaWithAlbum) bool {
	info, err := os.Stat(target)
	return err == nil && info.Mode().IsRegular() && info.Size() == int64(media.Signature.SignatureSize)
}

// writeOriginal writes in a temporary file renamed once complete: a file present under the target name is never a partial download.
func (d *DownloadByTag) writeOriginal(owner ownermodel.Owner, mediaId catalog.MediaId, target string) error {
	reader, err := d.OriginalReader(owner.Value(), mediaId.Value())
	if err != nil {
		return err
	}
	defer reader.Close()

	temp, err := os.CreateTemp(filepath.Dir(target), tempFilePrefix+"*")
	if err != nil {
		return err
	}

	_, err = io.Copy(temp, reader)
	if closeErr := temp.Close(); err == nil {
		err = closeErr
	}
	if err == nil {
		err = os.Rename(temp.Name(), target)
	}
	if err != nil {
		_ = os.Remove(temp.Name())
	}
	return err
}

// removeTempFilesOfInterruptedRuns only deletes the files created by writeOriginal: the target directory may hold anything else.
func removeTempFilesOfInterruptedRuns(targetDir string) error {
	entries, err := os.ReadDir(targetDir)
	if err != nil {
		return errors.Wrapf(err, "failed to read the target directory %s", targetDir)
	}

	for _, entry := range entries {
		if entry.Type().IsRegular() && strings.HasPrefix(entry.Name(), tempFilePrefix) {
			err = os.Remove(filepath.Join(targetDir, entry.Name()))
			if err != nil {
				return errors.Wrapf(err, "failed to remove the temporary file %s of an interrupted download", entry.Name())
			}
		}
	}

	return nil
}

func targetFilename(media *catalog.MediaWithAlbum) string {
	signature := media.Signature.SignatureSha256
	if len(signature) > 8 {
		signature = signature[:8]
	}

	return fmt.Sprintf("%s_%s%s", media.Details.DateTime.Format(dateFormatInFilename), signature, strings.ToLower(path.Ext(media.Filename)))
}
