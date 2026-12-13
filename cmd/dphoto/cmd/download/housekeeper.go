package download

import (
	"os"
	"path"
	"path/filepath"

	"github.com/pkg/errors"
)

// Housekeeper deletes the orphans: the media files no longer expected in the target directory.
type Housekeeper struct {
	Listener Listener
}

// DeleteOrphans deletes each orphan, and the folders it leaves empty, but never the target directory itself.
func (h *Housekeeper) DeleteOrphans(targetDir string, orphans []string) ([]string, error) {
	var deleted []string
	for _, orphan := range orphans {
		file := filepath.Join(targetDir, filepath.FromSlash(orphan))
		err := os.Remove(file)
		if err != nil && !os.IsNotExist(err) {
			return deleted, errors.Wrapf(err, "failed to delete %s", file)
		}

		deleted = append(deleted, orphan)
		h.Listener.OnOrphanDeleted(orphan)

		err = removeEmptyFolders(targetDir, path.Dir(orphan))
		if err != nil {
			return deleted, err
		}
	}

	return deleted, nil
}

// removeEmptyFolders removes the folder, relative to the target directory, and its parents while they are empty.
func removeEmptyFolders(targetDir, folder string) error {
	for ; folder != "." && folder != "/"; folder = path.Dir(folder) {
		dir := filepath.Join(targetDir, filepath.FromSlash(folder))
		entries, err := os.ReadDir(dir)
		if err != nil || len(entries) > 0 {
			return nil
		}

		err = os.Remove(dir)
		if err != nil {
			return errors.Wrapf(err, "failed to delete the empty directory %s", dir)
		}
	}
	return nil
}
