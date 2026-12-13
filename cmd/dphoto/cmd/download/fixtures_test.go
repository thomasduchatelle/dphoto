package download_test

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/thomasduchatelle/dphoto/cmd/dphoto/cmd/download"
	"github.com/thomasduchatelle/dphoto/pkg/archive"
	"github.com/thomasduchatelle/dphoto/pkg/backup"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

const (
	owner = ownermodel.Owner("ironman")

	original01 = "original-01"
	original02 = "original-02"
	original03 = "original-03"
	corrupted  = "corrupted"
)

var (
	lukeTag = mustTag("people:luke")
	leiaTag = mustTag("people:leia")

	filename01 = "2024-01-02_10-00-00_" + sha256Of(original01)[:8] + ".jpg"
	filename02 = "2024-02-03_11-30-00_" + sha256Of(original02)[:8] + ".mp4"
	filename03 = "2024-03-04_12-00-00_" + sha256Of(original03)[:8] + ".jpg"

	lukeMedia01 = catalog.InMemoryMedia{
		MediaMeta: catalog.MediaMeta{
			Id:        "media-01",
			Signature: signatureOf(original01),
			Filename:  "IMG_0001.JPG",
			Details:   catalog.MediaDetails{DateTime: time.Date(2024, 1, 2, 10, 0, 0, 0, time.UTC)},
			Tags:      []catalog.Tag{lukeTag},
		},
		AlbumId: catalog.NewAlbumIdFromStrings(owner.Value(), "/2024-01_Holiday"),
	}
	lukeAndLeiaMedia02 = catalog.InMemoryMedia{
		MediaMeta: catalog.MediaMeta{
			Id:        "media-02",
			Signature: signatureOf(original02),
			Filename:  "VID_0002.mp4",
			Details:   catalog.MediaDetails{DateTime: time.Date(2024, 2, 3, 11, 30, 0, 0, time.UTC)},
			Tags:      []catalog.Tag{lukeTag, leiaTag},
		},
		AlbumId: catalog.NewAlbumIdFromStrings(owner.Value(), "/2024-02_Ski"),
	}
	leiaMedia03 = catalog.InMemoryMedia{
		MediaMeta: catalog.MediaMeta{
			Id:        "media-03",
			Signature: signatureOf(original03),
			Filename:  "IMG_0003.jpg",
			Details:   catalog.MediaDetails{DateTime: time.Date(2024, 3, 4, 12, 0, 0, 0, time.UTC)},
			Tags:      []catalog.Tag{leiaTag},
		},
		AlbumId: catalog.NewAlbumIdFromStrings(owner.Value(), "/2024-03_Spring"),
	}

	interruptedStreamError = errors.New("connection reset while reading the original")
	unreadableFileError    = errors.New("unreadable file")
)

func catalogWithLukeAndLeia() *catalog.MediaQueriesInMemory {
	return &catalog.MediaQueriesInMemory{Medias: []catalog.InMemoryMedia{lukeMedia01, lukeAndLeiaMedia02, leiaMedia03}}
}

func archiveWithOriginals(originals map[catalog.MediaId]string) download.OriginalReader {
	return func(owner, mediaId string) (io.ReadCloser, error) {
		content, found := originals[catalog.MediaId(mediaId)]
		if !found {
			return nil, archive.NotFoundError
		}
		return io.NopCloser(strings.NewReader(content)), nil
	}
}

func archiveFailingMidStream(owner, mediaId string) (io.ReadCloser, error) {
	return io.NopCloser(io.MultiReader(strings.NewReader("partial-content"), &failingReader{})), nil
}

type failingReader struct{}

func (f *failingReader) Read(p []byte) (int, error) {
	return 0, interruptedStreamError
}

// sha256Analyser is the backup analyser reduced to the signature: it cannot read a file which content is 'corrupted'.
type sha256Analyser struct{}

func (s *sha256Analyser) Analyse(ctx context.Context, found backup.FoundMedia) (*backup.AnalysedMedia, error) {
	reader, err := found.ReadMedia()
	if err != nil {
		return nil, err
	}
	defer reader.Close()

	content, err := io.ReadAll(reader)
	if err != nil || string(content) == corrupted {
		return nil, unreadableFileError
	}
	return &backup.AnalysedMedia{FoundMedia: found, Sha256Hash: sha256Of(string(content))}, nil
}

type noopListener struct{}

func (n *noopListener) OnMediasFound(mediaCount, fileCount int)      {}
func (n *noopListener) OnLocalFileIgnored(path string, err error)    {}
func (n *noopListener) OnLocalFilesScanned(count int)                {}
func (n *noopListener) OnMediaProcessed(result download.MediaResult) {}
func (n *noopListener) OnOrphanDeleted(path string)                  {}

// ignoredFilesListener records the files the scanner ignored.
type ignoredFilesListener struct {
	noopListener
	ignored []string
}

func (i *ignoredFilesListener) OnLocalFileIgnored(path string, err error) {
	i.ignored = append(i.ignored, path)
}

func confirmDeletion(orphans []string) bool {
	return true
}

func declineDeletion(orphans []string) bool {
	return false
}

func sha256Of(content string) string {
	hash := sha256.Sum256([]byte(content))
	return hex.EncodeToString(hash[:])
}

func signatureOf(content string) catalog.MediaSignature {
	return catalog.MediaSignature{SignatureSha256: sha256Of(content), SignatureSize: len(content)}
}

func localFile(path, content string) download.LocalFile {
	return download.LocalFile{Path: path, Signature: signatureOf(content)}
}

func taggedWith(media catalog.InMemoryMedia, rawTag string) catalog.InMemoryMedia {
	media.Tags = []catalog.Tag{mustTag(rawTag)}
	return media
}

func missingTargetDir(t *testing.T) string {
	return filepath.Join(t.TempDir(), "tags")
}

// targetDirWith creates the target directory with the files, keyed by their slash-separated path.
func targetDirWith(t *testing.T, files map[string]string) string {
	dir := missingTargetDir(t)
	if err := os.MkdirAll(dir, 0755); err != nil {
		t.Fatal(err)
	}
	for name, content := range files {
		file := filepath.Join(dir, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(file), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(file, []byte(content), 0644); err != nil {
			t.Fatal(err)
		}
	}
	return dir
}

// readFiles lists every file with its content, and every empty directory with a trailing slash.
func readFiles(t *testing.T, dir string) map[string]string {
	files := make(map[string]string)
	err := filepath.WalkDir(dir, func(file string, entry fs.DirEntry, err error) error {
		if os.IsNotExist(err) && file == dir {
			return filepath.SkipDir
		}
		if err != nil || file == dir {
			return err
		}

		relativePath, err := filepath.Rel(dir, file)
		if err != nil {
			return err
		}
		relativePath = filepath.ToSlash(relativePath)

		if entry.IsDir() {
			children, err := os.ReadDir(file)
			if err == nil && len(children) == 0 {
				files[relativePath+"/"] = ""
			}
			return err
		}

		content, err := os.ReadFile(file)
		files[relativePath] = string(content)
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
	return files
}

func mustTag(raw string) catalog.Tag {
	tag, err := catalog.NewTag(raw)
	if err != nil {
		panic(err)
	}
	return tag
}
