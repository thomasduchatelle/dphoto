package download

import (
	"io"
	"os"
	"path/filepath"
	"strings"

	"github.com/pkg/errors"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

const tempFilePrefix = ".dphoto-download-"

// MediaDownloader places each media at its expected paths: a file already there with the right signature is kept, a
// file with another signature is overwritten, and a media already present elsewhere is copied rather than downloaded.
type MediaDownloader struct {
	OriginalReader OriginalReader
	Listener       Listener
}

// Download returns the result for each expected path, and the local files which are not expected: the orphans.
func (d *MediaDownloader) Download(owner ownermodel.Owner, targetDir string, medias []MediaToDownload, localFiles []LocalFile) ([]MediaResult, []string) {
	state := newLocalState(localFiles)
	preparedDirs := make(map[string]error)

	var results []MediaResult
	for _, media := range medias {
		for _, relativePath := range media.Paths {
			result := d.place(owner, targetDir, media, relativePath, state, preparedDirs)
			d.Listener.OnMediaProcessed(result)
			results = append(results, result)
		}
	}

	return results, state.remaining()
}

func (d *MediaDownloader) place(owner ownermodel.Owner, targetDir string, media MediaToDownload, relativePath string, state *localState, preparedDirs map[string]error) MediaResult {
	state.tickOff(relativePath)
	result := MediaResult{
		MediaId: media.MediaId,
		Path:    relativePath,
	}

	if signature, found := state.signatureAt(relativePath); found && signature == media.Signature {
		result.Status = StatusSkipped
		return result
	}

	target := filepath.Join(targetDir, filepath.FromSlash(relativePath))
	open, status := d.source(owner, targetDir, media, state)

	result.Status = status
	result.Err = prepareDirectory(filepath.Dir(target), preparedDirs)
	if result.Err == nil {
		result.Err = writeAtomically(target, open)
	}

	if result.Err != nil {
		result.Status = StatusFailed
	} else {
		state.written(relativePath, media.Signature)
	}
	return result
}

func (d *MediaDownloader) source(owner ownermodel.Owner, targetDir string, media MediaToDownload, state *localState) (func() (io.ReadCloser, error), Status) {
	if localCopy, found := state.localCopyOf(media.Signature); found {
		return func() (io.ReadCloser, error) {
			return os.Open(filepath.Join(targetDir, filepath.FromSlash(localCopy)))
		}, StatusCopied
	}

	return func() (io.ReadCloser, error) {
		return d.OriginalReader(owner.Value(), media.MediaId.Value())
	}, StatusDownloaded
}

// prepareDirectory creates the directory, and removes the temporary files of an interrupted run, once per directory.
func prepareDirectory(dir string, preparedDirs map[string]error) error {
	if err, prepared := preparedDirs[dir]; prepared {
		return err
	}

	err := os.MkdirAll(dir, 0755)
	if err == nil {
		err = removeTempFilesOfInterruptedRuns(dir)
	}
	preparedDirs[dir] = err
	return err
}

// removeTempFilesOfInterruptedRuns only deletes the files created by writeAtomically: the directory may hold anything else.
func removeTempFilesOfInterruptedRuns(dir string) error {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return errors.Wrapf(err, "failed to read the directory %s", dir)
	}

	for _, entry := range entries {
		if entry.Type().IsRegular() && strings.HasPrefix(entry.Name(), tempFilePrefix) {
			err = os.Remove(filepath.Join(dir, entry.Name()))
			if err != nil {
				return errors.Wrapf(err, "failed to remove the temporary file %s of an interrupted download", entry.Name())
			}
		}
	}

	return nil
}

// writeAtomically writes in a temporary file renamed once complete: a file present under the target name is never partial.
func writeAtomically(target string, open func() (io.ReadCloser, error)) error {
	reader, err := open()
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
