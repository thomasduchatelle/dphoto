package download

import (
	"io"
	"path"
	"strings"

	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

// Request is the download of the tagged medias of an owner into a target directory.
type Request struct {
	Owner     ownermodel.Owner
	TargetDir string
	RawTag    string // RawTag restricts the download to a single tag ; every tag of the owner is downloaded when empty
}

// MediaToDownload is a media expected in the target directory, at one path per tag it carries.
type MediaToDownload struct {
	MediaId   catalog.MediaId
	Signature catalog.MediaSignature
	Paths     []string // Paths are relative to the target directory, slash-separated: <namespace>/<value>/<filename>
}

// LocalFile is a media file found in the target directory.
type LocalFile struct {
	Path      string // Path is relative to the target directory, slash-separated
	Signature catalog.MediaSignature
}

type OriginalReader func(owner, mediaId string) (io.ReadCloser, error)

// Listener is notified, in real time, of the progress of the download.
type Listener interface {
	OnMediasFound(mediaCount, fileCount int)
	OnLocalFileIgnored(path string, err error)
	OnLocalFilesScanned(count int)
	OnMediaProcessed(result MediaResult)
	OnOrphanDeleted(path string)
}

type Status string

const (
	StatusDownloaded Status = "DOWNLOADED"
	StatusCopied     Status = "COPIED"
	StatusSkipped    Status = "SKIPPED"
	StatusFailed     Status = "FAILED"
)

type MediaResult struct {
	MediaId catalog.MediaId
	Path    string
	Status  Status
	Err     error
}

type Report struct {
	Medias  []MediaResult
	Orphans []string // Orphans are the media files of the target directory which are not expected: their media is no longer tagged
	Deleted []string // Deleted are the orphans deleted after the confirmation
}

func (r Report) Count(status Status) int {
	count := 0
	for _, result := range r.Medias {
		if result.Status == status {
			count++
		}
	}
	return count
}

func (r Report) Failures() []MediaResult {
	var failures []MediaResult
	for _, result := range r.Medias {
		if result.Status == StatusFailed {
			failures = append(failures, result)
		}
	}
	return failures
}

// TagFolder is the folder of the tag, relative to the target directory: a value may contain a colon, and a segment
// starting with a dot would be hidden from the scanner, or point to a parent directory.
func TagFolder(tag catalog.Tag) string {
	return path.Join(safeDirName(tag.Namespace()), safeDirName(tag.Value()))
}

func safeDirName(segment string) string {
	segment = strings.ReplaceAll(segment, ":", "_")
	if strings.HasPrefix(segment, ".") {
		return "_" + segment[1:]
	}
	return segment
}
