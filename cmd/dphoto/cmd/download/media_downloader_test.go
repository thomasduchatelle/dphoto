package download_test

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/thomasduchatelle/dphoto/cmd/dphoto/cmd/download"
	"github.com/thomasduchatelle/dphoto/pkg/archive"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

func TestMediaDownloader_Download(t *testing.T) {
	archiveWithAllOriginals := archiveWithOriginals(map[catalog.MediaId]string{
		"media-01": original01,
		"media-02": original02,
		"media-03": original03,
	})
	silentListener := new(noopListener)

	media01InLuke := download.MediaToDownload{MediaId: "media-01", Signature: signatureOf(original01), Paths: []string{"people/luke/" + filename01}}
	media02InLeiaAndLuke := download.MediaToDownload{MediaId: "media-02", Signature: signatureOf(original02), Paths: []string{"people/leia/" + filename02, "people/luke/" + filename02}}
	media03InLeia := download.MediaToDownload{MediaId: "media-03", Signature: signatureOf(original03), Paths: []string{"people/leia/" + filename03}}

	type fields struct {
		OriginalReader download.OriginalReader
		Listener       download.Listener
	}
	type args struct {
		owner      ownermodel.Owner
		targetDir  string
		medias     []download.MediaToDownload
		localFiles []download.LocalFile
	}
	tests := []struct {
		name        string
		fields      fields
		args        args
		want        []download.MediaResult
		wantOrphans []string
		expectFiles map[string]string
	}{
		{
			name:   "it should download each media once, and copy it locally in the folders of its other tags",
			fields: fields{OriginalReader: archiveWithAllOriginals, Listener: silentListener},
			args: args{
				owner:     owner,
				targetDir: missingTargetDir(t),
				medias:    []download.MediaToDownload{media01InLuke, media02InLeiaAndLuke, media03InLeia},
			},
			want: []download.MediaResult{
				{MediaId: "media-01", Path: "people/luke/" + filename01, Status: download.StatusDownloaded},
				{MediaId: "media-02", Path: "people/leia/" + filename02, Status: download.StatusDownloaded},
				{MediaId: "media-02", Path: "people/luke/" + filename02, Status: download.StatusCopied},
				{MediaId: "media-03", Path: "people/leia/" + filename03, Status: download.StatusDownloaded},
			},
			expectFiles: map[string]string{
				"people/leia/" + filename02: original02,
				"people/leia/" + filename03: original03,
				"people/luke/" + filename01: original01,
				"people/luke/" + filename02: original02,
			},
		},
		{
			name:   "it should skip a media already present at its path with the right signature",
			fields: fields{OriginalReader: archiveWithAllOriginals, Listener: silentListener},
			args: args{
				owner:      owner,
				targetDir:  targetDirWith(t, map[string]string{"people/luke/" + filename01: original01}),
				medias:     []download.MediaToDownload{media01InLuke},
				localFiles: []download.LocalFile{localFile("people/luke/"+filename01, original01)},
			},
			want: []download.MediaResult{
				{MediaId: "media-01", Path: "people/luke/" + filename01, Status: download.StatusSkipped},
			},
			expectFiles: map[string]string{
				"people/luke/" + filename01: original01,
			},
		},
		{
			name:   "it should override a file present at the path of a media with another signature",
			fields: fields{OriginalReader: archiveWithAllOriginals, Listener: silentListener},
			args: args{
				owner:      owner,
				targetDir:  targetDirWith(t, map[string]string{"people/luke/" + filename01: "truncated"}),
				medias:     []download.MediaToDownload{media01InLuke},
				localFiles: []download.LocalFile{localFile("people/luke/"+filename01, "truncated")},
			},
			want: []download.MediaResult{
				{MediaId: "media-01", Path: "people/luke/" + filename01, Status: download.StatusDownloaded},
			},
			expectFiles: map[string]string{
				"people/luke/" + filename01: original01,
			},
		},
		{
			name:   "it should copy a media from a file present elsewhere with its signature, instead of downloading it, and return that file as an orphan",
			fields: fields{OriginalReader: archiveWithOriginals(map[catalog.MediaId]string{}), Listener: silentListener},
			args: args{
				owner:      owner,
				targetDir:  targetDirWith(t, map[string]string{"people/leia-organa/" + filename03: original03}),
				medias:     []download.MediaToDownload{media03InLeia},
				localFiles: []download.LocalFile{localFile("people/leia-organa/"+filename03, original03)},
			},
			want: []download.MediaResult{
				{MediaId: "media-03", Path: "people/leia/" + filename03, Status: download.StatusCopied},
			},
			wantOrphans: []string{"people/leia-organa/" + filename03},
			expectFiles: map[string]string{
				"people/leia-organa/" + filename03: original03,
				"people/leia/" + filename03:        original03,
			},
		},
		{
			name:   "it should not copy a media from a file overridden during the run",
			fields: fields{OriginalReader: archiveWithAllOriginals, Listener: silentListener},
			args: args{
				owner:      owner,
				targetDir:  targetDirWith(t, map[string]string{"people/luke/" + filename01: original02}),
				medias:     []download.MediaToDownload{media01InLuke, media02InLeiaAndLuke},
				localFiles: []download.LocalFile{localFile("people/luke/"+filename01, original02)},
			},
			want: []download.MediaResult{
				{MediaId: "media-01", Path: "people/luke/" + filename01, Status: download.StatusDownloaded},
				{MediaId: "media-02", Path: "people/leia/" + filename02, Status: download.StatusDownloaded},
				{MediaId: "media-02", Path: "people/luke/" + filename02, Status: download.StatusCopied},
			},
			expectFiles: map[string]string{
				"people/leia/" + filename02: original02,
				"people/luke/" + filename01: original01,
				"people/luke/" + filename02: original02,
			},
		},
		{
			name:   "it should return the local files not expected as orphans",
			fields: fields{OriginalReader: archiveWithAllOriginals, Listener: silentListener},
			args: args{
				owner: owner,
				targetDir: targetDirWith(t, map[string]string{
					"holidays.jpg":              original03,
					"people/han/" + filename03:  original03,
					"people/luke/" + filename01: original01,
				}),
				medias: []download.MediaToDownload{media01InLuke},
				localFiles: []download.LocalFile{
					localFile("holidays.jpg", original03),
					localFile("people/han/"+filename03, original03),
					localFile("people/luke/"+filename01, original01),
				},
			},
			want: []download.MediaResult{
				{MediaId: "media-01", Path: "people/luke/" + filename01, Status: download.StatusSkipped},
			},
			wantOrphans: []string{"holidays.jpg", "people/han/" + filename03},
			expectFiles: map[string]string{
				"holidays.jpg":              original03,
				"people/han/" + filename03:  original03,
				"people/luke/" + filename01: original01,
			},
		},
		{
			name:   "it should report a media missing from the archive and carry on with the others",
			fields: fields{OriginalReader: archiveWithOriginals(map[catalog.MediaId]string{"media-03": original03}), Listener: silentListener},
			args: args{
				owner:     owner,
				targetDir: missingTargetDir(t),
				medias:    []download.MediaToDownload{media01InLuke, media03InLeia},
			},
			want: []download.MediaResult{
				{MediaId: "media-01", Path: "people/luke/" + filename01, Status: download.StatusFailed, Err: archive.NotFoundError},
				{MediaId: "media-03", Path: "people/leia/" + filename03, Status: download.StatusDownloaded},
			},
			expectFiles: map[string]string{
				"people/leia/" + filename03: original03,
				"people/luke/":              "",
			},
		},
		{
			name:   "it should neither leave a partial file nor replace an existing one when the original cannot be read until the end, and keep it expected",
			fields: fields{OriginalReader: archiveFailingMidStream, Listener: silentListener},
			args: args{
				owner:      owner,
				targetDir:  targetDirWith(t, map[string]string{"people/luke/" + filename01: "truncated"}),
				medias:     []download.MediaToDownload{media01InLuke},
				localFiles: []download.LocalFile{localFile("people/luke/"+filename01, "truncated")},
			},
			want: []download.MediaResult{
				{MediaId: "media-01", Path: "people/luke/" + filename01, Status: download.StatusFailed, Err: interruptedStreamError},
			},
			expectFiles: map[string]string{
				"people/luke/" + filename01: "truncated",
			},
		},
		{
			name:   "it should remove the temporary files of an interrupted run, and only them",
			fields: fields{OriginalReader: archiveWithAllOriginals, Listener: silentListener},
			args: args{
				owner: owner,
				targetDir: targetDirWith(t, map[string]string{
					"people/luke/.dphoto-download-123456": "partial-content",
					"people/luke/.dphoto-settings":        "not-a-download",
				}),
				medias: []download.MediaToDownload{media01InLuke},
			},
			want: []download.MediaResult{
				{MediaId: "media-01", Path: "people/luke/" + filename01, Status: download.StatusDownloaded},
			},
			expectFiles: map[string]string{
				"people/luke/.dphoto-settings": "not-a-download",
				"people/luke/" + filename01:    original01,
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			d := &download.MediaDownloader{
				OriginalReader: tt.fields.OriginalReader,
				Listener:       tt.fields.Listener,
			}
			got, gotOrphans := d.Download(tt.args.owner, tt.args.targetDir, tt.args.medias, tt.args.localFiles)
			assert.Equal(t, tt.want, got)
			assert.Equal(t, tt.wantOrphans, gotOrphans)

			assert.Equal(t, tt.expectFiles, readFiles(t, tt.args.targetDir))
		})
	}
}
