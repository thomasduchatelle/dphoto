package download_test

import (
	"context"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/thomasduchatelle/dphoto/cmd/dphoto/cmd/download"
	"github.com/thomasduchatelle/dphoto/pkg/archive"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

const (
	owner = ownermodel.Owner("ironman")

	original01 = "original-01"
	original02 = "original-02"
	original03 = "original-03"

	lukeFilename01 = "2024-01-02_10-00-00_aaaaaaaa.jpg"
	lukeFilename02 = "2024-02-03_11-30-00_bbbbbbbb.mp4"
	leiaFilename03 = "2024-03-04_12-00-00_cccccccc.jpg"
)

var (
	lukeTag = mustTag("people:luke")
	leiaTag = mustTag("people:leia")

	lukeMedia01 = catalog.InMemoryMedia{
		MediaMeta: catalog.MediaMeta{
			Id:        "media-01",
			Signature: catalog.MediaSignature{SignatureSha256: "aaaaaaaa11111111", SignatureSize: len(original01)},
			Filename:  "IMG_0001.JPG",
			Details:   catalog.MediaDetails{DateTime: time.Date(2024, 1, 2, 10, 0, 0, 0, time.UTC)},
			Tags:      []catalog.Tag{lukeTag},
		},
		AlbumId: catalog.NewAlbumIdFromStrings(owner.Value(), "/2024-01_Holiday"),
	}
	lukeAndLeiaMedia02 = catalog.InMemoryMedia{
		MediaMeta: catalog.MediaMeta{
			Id:        "media-02",
			Signature: catalog.MediaSignature{SignatureSha256: "bbbbbbbb22222222", SignatureSize: len(original02)},
			Filename:  "VID_0002.mp4",
			Details:   catalog.MediaDetails{DateTime: time.Date(2024, 2, 3, 11, 30, 0, 0, time.UTC)},
			Tags:      []catalog.Tag{lukeTag, leiaTag},
		},
		AlbumId: catalog.NewAlbumIdFromStrings(owner.Value(), "/2024-02_Ski"),
	}
	leiaMedia03 = catalog.InMemoryMedia{
		MediaMeta: catalog.MediaMeta{
			Id:        "media-03",
			Signature: catalog.MediaSignature{SignatureSha256: "cccccccc33333333", SignatureSize: len(original03)},
			Filename:  "IMG_0003.jpg",
			Details:   catalog.MediaDetails{DateTime: time.Date(2024, 3, 4, 12, 0, 0, 0, time.UTC)},
			Tags:      []catalog.Tag{leiaTag},
		},
		AlbumId: catalog.NewAlbumIdFromStrings(owner.Value(), "/2024-03_Spring"),
	}

	interruptedStreamError = errors.New("connection reset while reading the original")
)

func TestDownloadByTag_Download(t *testing.T) {
	isTagWithoutNamespaceError := func(t assert.TestingT, err error, i ...interface{}) bool {
		return assert.ErrorIs(t, err, catalog.TagWithoutNamespaceError)
	}

	catalogWithLukeAndLeia := func() *catalog.MediaQueriesInMemory {
		return &catalog.MediaQueriesInMemory{Medias: []catalog.InMemoryMedia{lukeMedia01, lukeAndLeiaMedia02, leiaMedia03}}
	}
	archiveWithAllOriginals := archiveWithOriginals(map[catalog.MediaId]string{
		"media-01": original01,
		"media-02": original02,
		"media-03": original03,
	})
	silentListener := new(noopListener)

	type fields struct {
		MediasByTagFinder download.MediasByTagFinder
		OriginalReader    download.OriginalReader
		Listener          download.Listener
	}
	type args struct {
		owner     ownermodel.Owner
		rawTag    string
		targetDir string
	}
	tests := []struct {
		name        string
		fields      fields
		args        args
		want        download.Report
		wantErr     assert.ErrorAssertionFunc
		expectFiles map[string]string
	}{
		{
			name:   "it should download the originals of every media carrying the tag, across albums",
			fields: fields{MediasByTagFinder: catalogWithLukeAndLeia(), OriginalReader: archiveWithAllOriginals, Listener: silentListener},
			args:   args{owner: owner, rawTag: "people:luke", targetDir: missingTargetDir(t)},
			want: download.Report{
				{MediaId: "media-01", Filename: lukeFilename01, Status: download.StatusDownloaded},
				{MediaId: "media-02", Filename: lukeFilename02, Status: download.StatusDownloaded},
			},
			wantErr: assert.NoError,
			expectFiles: map[string]string{
				lukeFilename01: original01,
				lukeFilename02: original02,
			},
		},
		{
			name:   "it should normalise the tag before searching the medias",
			fields: fields{MediasByTagFinder: catalogWithLukeAndLeia(), OriginalReader: archiveWithAllOriginals, Listener: silentListener},
			args:   args{owner: owner, rawTag: " People:Luke ", targetDir: missingTargetDir(t)},
			want: download.Report{
				{MediaId: "media-01", Filename: lukeFilename01, Status: download.StatusDownloaded},
				{MediaId: "media-02", Filename: lukeFilename02, Status: download.StatusDownloaded},
			},
			wantErr: assert.NoError,
			expectFiles: map[string]string{
				lukeFilename01: original01,
				lukeFilename02: original02,
			},
		},
		{
			name:        "it should reject favorite because favorites belong to users, not to the owner",
			fields:      fields{MediasByTagFinder: catalogWithLukeAndLeia(), OriginalReader: archiveWithAllOriginals, Listener: silentListener},
			args:        args{owner: owner, rawTag: "favorite", targetDir: missingTargetDir(t)},
			wantErr:     isTagWithoutNamespaceError,
			expectFiles: map[string]string{},
		},
		{
			name:        "it should return an empty report when no media carries the tag",
			fields:      fields{MediasByTagFinder: catalogWithLukeAndLeia(), OriginalReader: archiveWithAllOriginals, Listener: silentListener},
			args:        args{owner: owner, rawTag: "people:han", targetDir: missingTargetDir(t)},
			want:        nil,
			wantErr:     assert.NoError,
			expectFiles: map[string]string{},
		},
		{
			name:   "it should not download again a media already present in the target directory with the same size",
			fields: fields{MediasByTagFinder: catalogWithLukeAndLeia(), OriginalReader: archiveWithAllOriginals, Listener: silentListener},
			args: args{owner: owner, rawTag: "people:luke", targetDir: targetDirWith(t, map[string]string{
				lukeFilename01: "localcopy01",
			})},
			want: download.Report{
				{MediaId: "media-01", Filename: lukeFilename01, Status: download.StatusSkipped},
				{MediaId: "media-02", Filename: lukeFilename02, Status: download.StatusDownloaded},
			},
			wantErr: assert.NoError,
			expectFiles: map[string]string{
				lukeFilename01: "localcopy01",
				lukeFilename02: original02,
			},
		},
		{
			name:   "it should download again a media present in the target directory with a different size",
			fields: fields{MediasByTagFinder: catalogWithLukeAndLeia(), OriginalReader: archiveWithAllOriginals, Listener: silentListener},
			args: args{owner: owner, rawTag: "people:luke", targetDir: targetDirWith(t, map[string]string{
				lukeFilename01: "truncated",
			})},
			want: download.Report{
				{MediaId: "media-01", Filename: lukeFilename01, Status: download.StatusDownloaded},
				{MediaId: "media-02", Filename: lukeFilename02, Status: download.StatusDownloaded},
			},
			wantErr: assert.NoError,
			expectFiles: map[string]string{
				lukeFilename01: original01,
				lukeFilename02: original02,
			},
		},
		{
			name: "it should report a media missing from the archive and carry on with the others",
			fields: fields{
				MediasByTagFinder: catalogWithLukeAndLeia(),
				OriginalReader:    archiveWithOriginals(map[catalog.MediaId]string{"media-02": original02}),
				Listener:          silentListener,
			},
			args: args{owner: owner, rawTag: "people:luke", targetDir: missingTargetDir(t)},
			want: download.Report{
				{MediaId: "media-01", Filename: lukeFilename01, Status: download.StatusFailed, Err: archive.NotFoundError},
				{MediaId: "media-02", Filename: lukeFilename02, Status: download.StatusDownloaded},
			},
			wantErr: assert.NoError,
			expectFiles: map[string]string{
				lukeFilename02: original02,
			},
		},
		{
			name:   "it should neither leave a partial file nor replace an existing one when the original cannot be read until the end",
			fields: fields{MediasByTagFinder: catalogWithLukeAndLeia(), OriginalReader: archiveFailingMidStream, Listener: silentListener},
			args: args{owner: owner, rawTag: "people:leia", targetDir: targetDirWith(t, map[string]string{
				lukeFilename02: "truncated",
			})},
			want: download.Report{
				{MediaId: "media-02", Filename: lukeFilename02, Status: download.StatusFailed, Err: interruptedStreamError},
				{MediaId: "media-03", Filename: leiaFilename03, Status: download.StatusFailed, Err: interruptedStreamError},
			},
			wantErr: assert.NoError,
			expectFiles: map[string]string{
				lukeFilename02: "truncated",
			},
		},
		{
			name:   "it should remove the temporary files of an interrupted run, and only them",
			fields: fields{MediasByTagFinder: catalogWithLukeAndLeia(), OriginalReader: archiveWithAllOriginals, Listener: silentListener},
			args: args{owner: owner, rawTag: "people:luke", targetDir: targetDirWith(t, map[string]string{
				".dphoto-download-123456": "partial-content",
				".dphoto-settings":        "not-a-download",
				"notes.txt":               "not-a-download",
			})},
			want: download.Report{
				{MediaId: "media-01", Filename: lukeFilename01, Status: download.StatusDownloaded},
				{MediaId: "media-02", Filename: lukeFilename02, Status: download.StatusDownloaded},
			},
			wantErr: assert.NoError,
			expectFiles: map[string]string{
				".dphoto-settings": "not-a-download",
				"notes.txt":        "not-a-download",
				lukeFilename01:     original01,
				lukeFilename02:     original02,
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			d := &download.DownloadByTag{
				MediasByTagFinder: tt.fields.MediasByTagFinder,
				OriginalReader:    tt.fields.OriginalReader,
				Listener:          tt.fields.Listener,
			}
			got, err := d.Download(context.Background(), tt.args.owner, tt.args.rawTag, tt.args.targetDir)
			if tt.wantErr(t, err) {
				assert.Equal(t, tt.want, got)
			}

			assert.Equal(t, tt.expectFiles, readFiles(t, tt.args.targetDir))
		})
	}
}

type noopListener struct{}

func (n *noopListener) OnMediasFound(count int) {}

func (n *noopListener) OnMediaProcessed(result download.MediaResult) {}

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

func missingTargetDir(t *testing.T) string {
	return filepath.Join(t.TempDir(), "luke")
}

func targetDirWith(t *testing.T, files map[string]string) string {
	dir := missingTargetDir(t)
	if err := os.MkdirAll(dir, 0755); err != nil {
		t.Fatal(err)
	}
	for name, content := range files {
		if err := os.WriteFile(filepath.Join(dir, name), []byte(content), 0644); err != nil {
			t.Fatal(err)
		}
	}
	return dir
}

func readFiles(t *testing.T, dir string) map[string]string {
	files := make(map[string]string)
	entries, err := os.ReadDir(dir)
	if os.IsNotExist(err) {
		return files
	}
	if err != nil {
		t.Fatal(err)
	}
	for _, entry := range entries {
		content, err := os.ReadFile(filepath.Join(dir, entry.Name()))
		if err != nil {
			t.Fatal(err)
		}
		files[entry.Name()] = string(content)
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
