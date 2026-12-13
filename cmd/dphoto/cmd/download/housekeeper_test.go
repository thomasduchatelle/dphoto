package download_test

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/thomasduchatelle/dphoto/cmd/dphoto/cmd/download"
)

func TestHousekeeper_DeleteOrphans(t *testing.T) {
	type fields struct {
		Listener download.Listener
	}
	type args struct {
		targetDir string
		orphans   []string
	}
	tests := []struct {
		name        string
		fields      fields
		args        args
		want        []string
		wantErr     assert.ErrorAssertionFunc
		expectFiles map[string]string
	}{
		{
			name:   "it should delete the orphans and the folders they leave empty, and nothing else",
			fields: fields{Listener: new(noopListener)},
			args: args{
				targetDir: targetDirWith(t, map[string]string{
					"holidays.jpg":              original03,
					"people/han/" + filename03:  original03,
					"people/luke/" + filename01: original01,
					"people/luke/" + filename02: original02,
					"people/luke/notes.txt":     "not-a-media",
				}),
				orphans: []string{"holidays.jpg", "people/han/" + filename03, "people/luke/" + filename02},
			},
			want:    []string{"holidays.jpg", "people/han/" + filename03, "people/luke/" + filename02},
			wantErr: assert.NoError,
			expectFiles: map[string]string{
				"people/luke/" + filename01: original01,
				"people/luke/notes.txt":     "not-a-media",
			},
		},
		{
			name:   "it should never delete the target directory, even when it is left empty",
			fields: fields{Listener: new(noopListener)},
			args: args{
				targetDir: targetDirWith(t, map[string]string{
					"people/han/" + filename03: original03,
				}),
				orphans: []string{"people/han/" + filename03},
			},
			want:        []string{"people/han/" + filename03},
			wantErr:     assert.NoError,
			expectFiles: map[string]string{},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			h := &download.Housekeeper{
				Listener: tt.fields.Listener,
			}
			got, err := h.DeleteOrphans(tt.args.targetDir, tt.args.orphans)
			if tt.wantErr(t, err) {
				assert.Equal(t, tt.want, got)
			}

			assert.DirExists(t, tt.args.targetDir)
			assert.Equal(t, tt.expectFiles, readFiles(t, tt.args.targetDir))
		})
	}
}
