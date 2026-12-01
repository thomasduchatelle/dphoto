package main

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
)

func mustTag(raw string) catalog.Tag {
	tag, err := catalog.NewTag(raw)
	if err != nil {
		panic(err)
	}
	return tag
}

func TestConvertTagsForREST(t *testing.T) {
	type args struct {
		tags []catalog.Tag
	}
	tests := []struct {
		name string
		args args
		want string
	}{
		{
			name: "it should name each tag with its normalised string, in the order of the tags",
			args: args{tags: []catalog.Tag{mustTag("people:leia"), mustTag("people:luke"), mustTag("places:tatooine")}},
			want: `{"tags":[{"name":"people:leia"},{"name":"people:luke"},{"name":"places:tatooine"}]}`,
		},
		{
			name: "it should return an empty list when the owner has no tag",
			args: args{tags: nil},
			want: `{"tags":[]}`,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := json.Marshal(convertTagsForREST(tt.args.tags))
			require.NoError(t, err)
			assert.JSONEq(t, tt.want, string(got))
		})
	}
}
