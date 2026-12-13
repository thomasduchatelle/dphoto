package download_test

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/thomasduchatelle/dphoto/cmd/dphoto/cmd/download"
	"github.com/thomasduchatelle/dphoto/pkg/backup"
)

func TestLocalScanner_Scan(t *testing.T) {
	type fields struct {
		Analyser backup.Analyser
		Listener *ignoredFilesListener
	}
	type args struct {
		targetDir string
		folder    string
	}
	tests := []struct {
		name          string
		fields        fields
		args          args
		want          []download.LocalFile
		wantErr       assert.ErrorAssertionFunc
		expectIgnored []string
	}{
		{
			name:   "it should return the signature of every media file of the target directory, wherever it is, but in hidden folders",
			fields: fields{Analyser: new(sha256Analyser), Listener: new(ignoredFilesListener)},
			args: args{targetDir: targetDirWith(t, map[string]string{
				"holidays.jpg":              original03,
				"notes.txt":                 "not-a-media",
				".dphoto-download-123456":   "partial-content",
				".hidden/photo.jpg":         original03,
				"people/leia/" + filename02: original02,
				"people/luke/" + filename01: original01,
			})},
			want: []download.LocalFile{
				localFile("holidays.jpg", original03),
				localFile("people/leia/"+filename02, original02),
				localFile("people/luke/"+filename01, original01),
			},
			wantErr: assert.NoError,
		},
		{
			name:   "it should only scan the folder requested",
			fields: fields{Analyser: new(sha256Analyser), Listener: new(ignoredFilesListener)},
			args: args{folder: "people/luke", targetDir: targetDirWith(t, map[string]string{
				"holidays.jpg":              original03,
				"people/leia/" + filename02: original02,
				"people/luke/" + filename01: original01,
			})},
			want: []download.LocalFile{
				localFile("people/luke/"+filename01, original01),
			},
			wantErr: assert.NoError,
		},
		{
			name:   "it should scan the target directory when it is a symbolic link",
			fields: fields{Analyser: new(sha256Analyser), Listener: new(ignoredFilesListener)},
			args: args{targetDir: symlinkTo(t, targetDirWith(t, map[string]string{
				"people/luke/" + filename01: original01,
			}))},
			want: []download.LocalFile{
				localFile("people/luke/"+filename01, original01),
			},
			wantErr: assert.NoError,
		},
		{
			name:    "it should return nothing when the folder doesn't exist",
			fields:  fields{Analyser: new(sha256Analyser), Listener: new(ignoredFilesListener)},
			args:    args{targetDir: missingTargetDir(t), folder: "people/luke"},
			want:    nil,
			wantErr: assert.NoError,
		},
		{
			name:   "it should ignore a file that cannot be analysed",
			fields: fields{Analyser: new(sha256Analyser), Listener: new(ignoredFilesListener)},
			args: args{targetDir: targetDirWith(t, map[string]string{
				"people/luke/" + filename01: corrupted,
				"people/luke/" + filename02: original02,
			})},
			want: []download.LocalFile{
				localFile("people/luke/"+filename02, original02),
			},
			wantErr:       assert.NoError,
			expectIgnored: []string{"people/luke/" + filename01},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s := &download.LocalScanner{
				Analyser: tt.fields.Analyser,
				Listener: tt.fields.Listener,
			}
			got, err := s.Scan(context.Background(), tt.args.targetDir, tt.args.folder)
			if tt.wantErr(t, err) {
				assert.Equal(t, tt.want, got)
			}

			assert.Equal(t, tt.expectIgnored, tt.fields.Listener.ignored)
		})
	}
}

func symlinkTo(t *testing.T, dir string) string {
	link := filepath.Join(t.TempDir(), "link")
	if err := os.Symlink(dir, link); err != nil {
		t.Fatal(err)
	}
	return link
}
