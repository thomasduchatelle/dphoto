package download_test

import (
	"context"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/thomasduchatelle/dphoto/cmd/dphoto/cmd/download"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
)

func TestTagsDownload_Download(t *testing.T) {
	isTagWithoutNamespaceError := func(t assert.TestingT, err error, i ...interface{}) bool {
		return assert.ErrorIs(t, err, catalog.TagWithoutNamespaceError)
	}

	silentListener := new(noopListener)
	finderWithLukeAndLeia := func() *download.MediaFinder {
		return &download.MediaFinder{TaggedMediaQueries: catalogWithLukeAndLeia()}
	}
	scanner := &download.LocalScanner{Analyser: new(sha256Analyser), Listener: silentListener}
	downloaderWithAllOriginals := &download.MediaDownloader{
		OriginalReader: archiveWithOriginals(map[catalog.MediaId]string{
			"media-01": original01,
			"media-02": original02,
			"media-03": original03,
		}),
		Listener: silentListener,
	}
	housekeeper := &download.Housekeeper{Listener: silentListener}

	type fields struct {
		MediaFinder     *download.MediaFinder
		LocalScanner    *download.LocalScanner
		MediaDownloader *download.MediaDownloader
		Housekeeper     *download.Housekeeper
		ConfirmDeletion download.OrphansConfirmation
		Listener        download.Listener
	}
	type args struct {
		request download.Request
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
			name:   "it should download every tagged media, and delete the media files no longer expected once confirmed",
			fields: fields{MediaFinder: finderWithLukeAndLeia(), LocalScanner: scanner, MediaDownloader: downloaderWithAllOriginals, Housekeeper: housekeeper, ConfirmDeletion: confirmDeletion, Listener: silentListener},
			args: args{request: download.Request{Owner: owner, TargetDir: targetDirWith(t, map[string]string{
				"people/han/" + filename03:  original03,
				"people/luke/" + filename01: original01,
				"people/luke/notes.txt":     "not-a-media",
			})}},
			want: download.Report{
				Medias: []download.MediaResult{
					{MediaId: "media-01", Path: "people/luke/" + filename01, Status: download.StatusSkipped},
					{MediaId: "media-02", Path: "people/leia/" + filename02, Status: download.StatusDownloaded},
					{MediaId: "media-02", Path: "people/luke/" + filename02, Status: download.StatusCopied},
					{MediaId: "media-03", Path: "people/leia/" + filename03, Status: download.StatusCopied},
				},
				Orphans: []string{"people/han/" + filename03},
				Deleted: []string{"people/han/" + filename03},
			},
			wantErr: assert.NoError,
			expectFiles: map[string]string{
				"people/leia/" + filename02: original02,
				"people/leia/" + filename03: original03,
				"people/luke/" + filename01: original01,
				"people/luke/" + filename02: original02,
				"people/luke/notes.txt":     "not-a-media",
			},
		},
		{
			name:   "it should keep the orphans when their deletion is declined",
			fields: fields{MediaFinder: finderWithLukeAndLeia(), LocalScanner: scanner, MediaDownloader: downloaderWithAllOriginals, Housekeeper: housekeeper, ConfirmDeletion: declineDeletion, Listener: silentListener},
			args: args{request: download.Request{Owner: owner, RawTag: "people:luke", TargetDir: targetDirWith(t, map[string]string{
				"people/luke/" + filename03: original03,
			})}},
			want: download.Report{
				Medias: []download.MediaResult{
					{MediaId: "media-01", Path: "people/luke/" + filename01, Status: download.StatusDownloaded},
					{MediaId: "media-02", Path: "people/luke/" + filename02, Status: download.StatusDownloaded},
				},
				Orphans: []string{"people/luke/" + filename03},
			},
			wantErr: assert.NoError,
			expectFiles: map[string]string{
				"people/luke/" + filename01: original01,
				"people/luke/" + filename02: original02,
				"people/luke/" + filename03: original03,
			},
		},
		{
			name:   "it should only download the requested tag, normalised, and only look for orphans in its folder",
			fields: fields{MediaFinder: finderWithLukeAndLeia(), LocalScanner: scanner, MediaDownloader: downloaderWithAllOriginals, Housekeeper: housekeeper, ConfirmDeletion: confirmDeletion, Listener: silentListener},
			args: args{request: download.Request{Owner: owner, RawTag: " People:Luke ", TargetDir: targetDirWith(t, map[string]string{
				"holidays.jpg":              original03,
				"people/han/" + filename03:  original03,
				"people/luke/" + filename03: original03,
			})}},
			want: download.Report{
				Medias: []download.MediaResult{
					{MediaId: "media-01", Path: "people/luke/" + filename01, Status: download.StatusDownloaded},
					{MediaId: "media-02", Path: "people/luke/" + filename02, Status: download.StatusDownloaded},
				},
				Orphans: []string{"people/luke/" + filename03},
				Deleted: []string{"people/luke/" + filename03},
			},
			wantErr: assert.NoError,
			expectFiles: map[string]string{
				"holidays.jpg":              original03,
				"people/han/" + filename03:  original03,
				"people/luke/" + filename01: original01,
				"people/luke/" + filename02: original02,
			},
		},
		{
			name:        "it should reject favorite because favorites belong to users, not to the owner",
			fields:      fields{MediaFinder: finderWithLukeAndLeia(), LocalScanner: scanner, MediaDownloader: downloaderWithAllOriginals, Housekeeper: housekeeper, ConfirmDeletion: confirmDeletion, Listener: silentListener},
			args:        args{request: download.Request{Owner: owner, RawTag: "favorite", TargetDir: missingTargetDir(t)}},
			want:        download.Report{},
			wantErr:     isTagWithoutNamespaceError,
			expectFiles: map[string]string{},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			d := &download.TagsDownload{
				MediaFinder:     tt.fields.MediaFinder,
				LocalScanner:    tt.fields.LocalScanner,
				MediaDownloader: tt.fields.MediaDownloader,
				Housekeeper:     tt.fields.Housekeeper,
				ConfirmDeletion: tt.fields.ConfirmDeletion,
				Listener:        tt.fields.Listener,
			}
			got, err := d.Download(context.Background(), tt.args.request)
			if tt.wantErr(t, err) {
				assert.Equal(t, tt.want, got)
			}

			assert.Equal(t, tt.expectFiles, readFiles(t, tt.args.request.TargetDir))
		})
	}
}
