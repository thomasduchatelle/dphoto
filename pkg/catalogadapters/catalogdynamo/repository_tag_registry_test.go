package catalogdynamo

import (
	"context"
	"slices"
	"sync"
	"testing"

	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/thomasduchatelle/dphoto/pkg/awssupport/dynamotestutils"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
)

func TestRepository_FindTags(t *testing.T) {
	dyn := dynamotestutils.NewTestContext(context.Background(), t)

	peopleLeia := mustTag("people:leia")
	registeredTagOfAnotherOwner := func(tag catalog.Tag) map[string]types.AttributeValue {
		item := registeredTag(tag, 1)
		item["PK"] = &types.AttributeValueMemberS{Value: "natasha@romanoff.com#TAGS"}
		return item
	}
	invalidRegisteredTag := func() map[string]types.AttributeValue {
		item := registeredTag(peopleLuke, 1)
		item["SK"] = &types.AttributeValueMemberS{Value: "TAG#favorite"}
		item["Tag"] = &types.AttributeValueMemberS{Value: "favorite"}
		return item
	}

	type args struct {
		owner ownermodel.Owner
	}
	tests := []struct {
		name    string
		before  []map[string]types.AttributeValue
		args    args
		want    []catalog.Tag
		wantErr assert.ErrorAssertionFunc
	}{
		{
			name:    "it should return the tags of the owner ordered by name, grouped by namespace",
			before:  []map[string]types.AttributeValue{registeredTag(tatooine, 2), registeredTag(peopleLuke, 1), registeredTag(peopleLeia, 3)},
			args:    args{owner: tagOwner},
			want:    []catalog.Tag{peopleLeia, peopleLuke, tatooine},
			wantErr: assert.NoError,
		},
		{
			name:    "it should return no tag when the owner has not tagged any media",
			before:  nil,
			args:    args{owner: tagOwner},
			want:    nil,
			wantErr: assert.NoError,
		},
		{
			name:    "it should not return the tags of another owner",
			before:  []map[string]types.AttributeValue{registeredTag(tatooine, 1), registeredTagOfAnotherOwner(peopleLuke)},
			args:    args{owner: tagOwner},
			want:    []catalog.Tag{tatooine},
			wantErr: assert.NoError,
		},
		{
			name:    "it should not return a tag no media carries, while concurrent updates have not all landed yet",
			before:  []map[string]types.AttributeValue{registeredTag(tatooine, 1), registeredTag(peopleLuke, 0), registeredTag(peopleLeia, -1)},
			args:    args{owner: tagOwner},
			want:    []catalog.Tag{tatooine},
			wantErr: assert.NoError,
		},
		{
			name:    "it should ignore a registered value that is no longer a valid tag",
			before:  []map[string]types.AttributeValue{registeredTag(tatooine, 1), invalidRegisteredTag()},
			args:    args{owner: tagOwner},
			want:    []catalog.Tag{tatooine},
			wantErr: assert.NoError,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			dyn := dyn.Subtest(t)
			require.NoError(t, dyn.WithDbContent(dyn.Ctx, tt.before))
			r := &Repository{client: dyn.Client, table: dyn.Table}

			got, err := r.FindTags(context.Background(), tt.args.owner)
			if !tt.wantErr(t, err) {
				return
			}
			assert.Equal(t, tt.want, got)
		})
	}
}

// tagOperation adds (or removes) the tag of a media of tagOwner.
type tagOperation struct {
	remove bool
	media  catalog.CreateMediaRequest
	tag    catalog.Tag
}

func (o tagOperation) run(r *Repository) error {
	if o.remove {
		return r.RemoveTag(context.Background(), tagOwner, o.media.Id, o.tag)
	}
	return r.AddTag(context.Background(), tagOwner, o.media.Id, o.tag)
}

func TestRepository_TagRegistry_concurrentOperations(t *testing.T) {
	dyn := dynamotestutils.NewTestContext(context.Background(), t)

	repeat := func(times int, operations ...tagOperation) []tagOperation {
		var repeated []tagOperation
		for range times {
			repeated = append(repeated, operations...)
		}
		return repeated
	}

	tests := []struct {
		name              string
		before            []map[string]types.AttributeValue
		operations        []tagOperation
		expectTagRegistry map[string]int64
	}{
		{
			name:   "it should unregister the tag when its last medias are untagged concurrently",
			before: slices.Concat(taggedMediaContent(janMedia, tatooine), taggedMediaContent(aprMedia, tatooine), taggedMediaContent(julMedia, tatooine), []map[string]types.AttributeValue{registeredTag(tatooine, 3)}),
			operations: []tagOperation{
				{remove: true, media: janMedia, tag: tatooine},
				{remove: true, media: aprMedia, tag: tatooine},
				{remove: true, media: julMedia, tag: tatooine},
			},
			expectTagRegistry: map[string]int64{},
		},
		{
			name:   "it should keep the tag registered when its last media is untagged while another is tagged",
			before: slices.Concat(taggedMediaContent(janMedia, tatooine), taggedMediaContent(aprMedia), taggedMediaContent(julMedia), []map[string]types.AttributeValue{registeredTag(tatooine, 1)}),
			operations: []tagOperation{
				{remove: true, media: janMedia, tag: tatooine},
				{media: aprMedia, tag: tatooine},
				{media: julMedia, tag: tatooine},
			},
			expectTagRegistry: map[string]int64{"places:tatooine": 2},
		},
		{
			name:   "it should count each media once when the same medias are tagged several times concurrently",
			before: slices.Concat(taggedMediaContent(janMedia), taggedMediaContent(aprMedia)),
			operations: repeat(5,
				tagOperation{media: janMedia, tag: tatooine},
				tagOperation{media: aprMedia, tag: tatooine},
			),
			expectTagRegistry: map[string]int64{"places:tatooine": 2},
		},
		{
			name:   "it should not count anymore the medias untagged several times concurrently",
			before: slices.Concat(taggedMediaContent(janMedia, tatooine), taggedMediaContent(aprMedia, tatooine), []map[string]types.AttributeValue{registeredTag(tatooine, 2)}),
			operations: repeat(5,
				tagOperation{remove: true, media: janMedia, tag: tatooine},
				tagOperation{remove: true, media: aprMedia, tag: tatooine},
			),
			expectTagRegistry: map[string]int64{},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			dyn := dyn.Subtest(t)
			require.NoError(t, dyn.WithDbContent(dyn.Ctx, tt.before))
			r := &Repository{client: dyn.Client, table: dyn.Table}

			start := make(chan struct{})
			errs := make([]error, len(tt.operations))
			var wg sync.WaitGroup
			for i, operation := range tt.operations {
				wg.Add(1)
				go func() {
					defer wg.Done()
					<-start
					errs[i] = operation.run(r)
				}()
			}
			close(start)
			wg.Wait()

			for _, err := range errs {
				require.NoError(t, err)
			}
			assert.Equal(t, tt.expectTagRegistry, tagRegistry(t, dyn))
		})
	}
}

func TestRepository_TagRegistry_concurrentAddAndRemoveOnTheSameMedia(t *testing.T) {
	dyn := dynamotestutils.NewTestContext(context.Background(), t)
	require.NoError(t, dyn.WithDbContent(dyn.Ctx, slices.Concat(taggedMediaContent(janMedia), taggedMediaContent(julMedia, tatooine), []map[string]types.AttributeValue{registeredTag(tatooine, 1)})))
	r := &Repository{client: dyn.Client, table: dyn.Table}

	start := make(chan struct{})
	var wg sync.WaitGroup
	for i := range 10 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			assert.NoError(t, tagOperation{remove: i%2 == 0, media: janMedia, tag: tatooine}.run(r))
		}()
	}
	close(start)
	wg.Wait()

	medias := map[string]int64{}
	for _, tags := range tagsOfAlbumMedias(t, r) {
		for _, tag := range tags {
			medias[tag]++
		}
	}
	assert.Equal(t, medias, tagRegistry(t, dyn), "the registry must count the medias carrying the tag, whatever the order the add and remove landed")
}
