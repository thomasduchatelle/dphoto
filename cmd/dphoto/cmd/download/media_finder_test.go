package download_test

import (
	"context"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/thomasduchatelle/dphoto/cmd/dphoto/cmd/download"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

func TestMediaFinder_Find(t *testing.T) {
	dotsTag := mustTag("people:..")

	type fields struct {
		TaggedMediaQueries download.TaggedMediaQueries
	}
	type args struct {
		owner ownermodel.Owner
		tag   *catalog.Tag
	}
	tests := []struct {
		name    string
		fields  fields
		args    args
		want    []download.MediaToDownload
		wantErr assert.ErrorAssertionFunc
	}{
		{
			name:   "it should place every tagged media in the <namespace>/<value> folder of each of its tags",
			fields: fields{TaggedMediaQueries: catalogWithLukeAndLeia()},
			args:   args{owner: owner},
			want: []download.MediaToDownload{
				{MediaId: "media-01", Signature: signatureOf(original01), Paths: []string{"people/luke/" + filename01}},
				{MediaId: "media-02", Signature: signatureOf(original02), Paths: []string{"people/leia/" + filename02, "people/luke/" + filename02}},
				{MediaId: "media-03", Signature: signatureOf(original03), Paths: []string{"people/leia/" + filename03}},
			},
			wantErr: assert.NoError,
		},
		{
			name:   "it should only place the medias carrying the requested tag, in the folder of that tag",
			fields: fields{TaggedMediaQueries: catalogWithLukeAndLeia()},
			args:   args{owner: owner, tag: &lukeTag},
			want: []download.MediaToDownload{
				{MediaId: "media-01", Signature: signatureOf(original01), Paths: []string{"people/luke/" + filename01}},
				{MediaId: "media-02", Signature: signatureOf(original02), Paths: []string{"people/luke/" + filename02}},
			},
			wantErr: assert.NoError,
		},
		{
			name:    "it should return no media when the owner has no tagged media",
			fields:  fields{TaggedMediaQueries: &catalog.MediaQueriesInMemory{}},
			args:    args{owner: owner},
			want:    []download.MediaToDownload{},
			wantErr: assert.NoError,
		},
		{
			name:   "it should keep a tag inside its own folder when its value is made of dots",
			fields: fields{TaggedMediaQueries: &catalog.MediaQueriesInMemory{Medias: []catalog.InMemoryMedia{taggedWith(lukeMedia01, "people:..")}}},
			args:   args{owner: owner, tag: &dotsTag},
			want: []download.MediaToDownload{
				{MediaId: "media-01", Signature: signatureOf(original01), Paths: []string{"people/_./" + filename01}},
			},
			wantErr: assert.NoError,
		},
		{
			name:   "it should not hide the folder of a tag starting with a dot",
			fields: fields{TaggedMediaQueries: &catalog.MediaQueriesInMemory{Medias: []catalog.InMemoryMedia{taggedWith(lukeMedia01, "tech:.net")}}},
			args:   args{owner: owner},
			want: []download.MediaToDownload{
				{MediaId: "media-01", Signature: signatureOf(original01), Paths: []string{"tech/_net/" + filename01}},
			},
			wantErr: assert.NoError,
		},
		{
			name:   "it should replace the colons of a tag value in its folder name",
			fields: fields{TaggedMediaQueries: &catalog.MediaQueriesInMemory{Medias: []catalog.InMemoryMedia{taggedWith(lukeMedia01, "people:luke:skywalker")}}},
			args:   args{owner: owner},
			want: []download.MediaToDownload{
				{MediaId: "media-01", Signature: signatureOf(original01), Paths: []string{"people/luke_skywalker/" + filename01}},
			},
			wantErr: assert.NoError,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			f := &download.MediaFinder{
				TaggedMediaQueries: tt.fields.TaggedMediaQueries,
			}
			got, err := f.Find(context.Background(), tt.args.owner, tt.args.tag)
			if tt.wantErr(t, err) {
				assert.Equal(t, tt.want, got)
			}
		})
	}
}
