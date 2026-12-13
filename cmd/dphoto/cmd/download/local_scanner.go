package download

import (
	"context"
	"os"
	"path"
	"path/filepath"

	"github.com/pkg/errors"
	"github.com/thomasduchatelle/dphoto/pkg/backup"
	"github.com/thomasduchatelle/dphoto/pkg/backupadapters/filesystemvolume"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
)

// LocalScanner finds the media files already present in the target directory, and their signature, with the analyser
// used by the backup: a downloaded original has the signature it had when it was backed up.
type LocalScanner struct {
	Analyser backup.Analyser
	Listener Listener
}

// Scan returns the media files of the folder (relative to the target directory, the whole directory when empty), with
// their path relative to the target directory. A file that cannot be analysed is ignored.
func (s *LocalScanner) Scan(ctx context.Context, targetDir string, folder string) ([]LocalFile, error) {
	dir, err := filepath.EvalSymlinks(filepath.Join(targetDir, filepath.FromSlash(folder)))
	if os.IsNotExist(err) {
		return nil, nil
	}
	if err != nil {
		return nil, errors.Wrapf(err, "failed to resolve %s", targetDir)
	}

	found, err := filesystemvolume.New(dir).FindMedias(ctx)
	if err != nil {
		return nil, errors.Wrapf(err, "failed to scan %s", dir)
	}

	files := make([]LocalFile, 0, len(found))
	for _, media := range found {
		mediaPath := media.MediaPath()
		relativePath := path.Join(folder, mediaPath.Path, mediaPath.Filename)

		analysed, err := s.Analyser.Analyse(ctx, media)
		if err != nil {
			s.Listener.OnLocalFileIgnored(relativePath, err)
			continue
		}

		files = append(files, LocalFile{
			Path:      relativePath,
			Signature: catalog.MediaSignature{SignatureSha256: analysed.Sha256Hash, SignatureSize: media.Size()},
		})
	}

	return files, nil
}
