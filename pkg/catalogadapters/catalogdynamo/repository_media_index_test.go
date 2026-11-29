package catalogdynamo

import (
	"context"
	"testing"

	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/thomasduchatelle/dphoto/pkg/awssupport/appdynamodb"
	"github.com/thomasduchatelle/dphoto/pkg/awssupport/dynamotestutils"
)

func TestRepository_putIndexSibling(t *testing.T) {
	dyn := dynamotestutils.NewTestContext(context.Background(), t)

	type args struct {
		item    map[string]types.AttributeValue
		version int64
	}
	tests := []struct {
		name             string
		before           []map[string]types.AttributeValue
		args             args
		expectTagIndexes []tagIndexItem
		wantErr          assert.ErrorAssertionFunc
	}{
		{
			name:             "it should write the sibling when there is none",
			before:           nil,
			args:             args{item: tagSibling(janMedia, tatooine, 5), version: 5},
			expectTagIndexes: []tagIndexItem{tagIndexItemOf(janMedia, tatooine, 5)},
			wantErr:          assert.NoError,
		},
		{
			name:             "it should overwrite a sibling written by an older operation",
			before:           []map[string]types.AttributeValue{tagSibling(janMedia, tatooine, 3)},
			args:             args{item: tagSibling(janMedia, tatooine, 5), version: 5},
			expectTagIndexes: []tagIndexItem{tagIndexItemOf(janMedia, tatooine, 5)},
			wantErr:          assert.NoError,
		},
		{
			name:             "it should overwrite a sibling written before it was versioned",
			before:           []map[string]types.AttributeValue{legacyTagSibling(janMedia, tatooine)},
			args:             args{item: tagSibling(janMedia, tatooine, 5), version: 5},
			expectTagIndexes: []tagIndexItem{tagIndexItemOf(janMedia, tatooine, 5)},
			wantErr:          assert.NoError,
		},
		{
			name:             "it should keep a sibling written by a newer operation, without error",
			before:           []map[string]types.AttributeValue{tagSibling(janMedia, tatooine, 7)},
			args:             args{item: tagSibling(janMedia, tatooine, 5), version: 5},
			expectTagIndexes: []tagIndexItem{tagIndexItemOf(janMedia, tatooine, 7)},
			wantErr:          assert.NoError,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			dyn := dyn.Subtest(t)
			require.NoError(t, dyn.WithDbContent(dyn.Ctx, tt.before))
			r := &Repository{client: dyn.Client, table: dyn.Table}

			err := r.putIndexSibling(context.Background(), tt.args.item, tt.args.version)
			tt.wantErr(t, err)

			assert.Equal(t, tt.expectTagIndexes, tagIndexItems(t, dyn))
		})
	}
}

func TestRepository_deleteIndexSibling(t *testing.T) {
	dyn := dynamotestutils.NewTestContext(context.Background(), t)

	type args struct {
		siblingKey appdynamodb.TablePk
		version    int64
	}
	tests := []struct {
		name             string
		before           []map[string]types.AttributeValue
		args             args
		expectTagIndexes []tagIndexItem
		wantErr          assert.ErrorAssertionFunc
	}{
		{
			name:             "it should delete a sibling written by an older operation",
			before:           []map[string]types.AttributeValue{tagSibling(janMedia, tatooine, 3)},
			args:             args{siblingKey: TagPrimaryKey(tagOwner, janMedia.Id, tatooine), version: 5},
			expectTagIndexes: nil,
			wantErr:          assert.NoError,
		},
		{
			name:             "it should delete a sibling written before it was versioned",
			before:           []map[string]types.AttributeValue{legacyTagSibling(janMedia, tatooine)},
			args:             args{siblingKey: TagPrimaryKey(tagOwner, janMedia.Id, tatooine), version: 5},
			expectTagIndexes: nil,
			wantErr:          assert.NoError,
		},
		{
			name:             "it should keep a sibling written by a newer operation, without error",
			before:           []map[string]types.AttributeValue{tagSibling(janMedia, tatooine, 7)},
			args:             args{siblingKey: TagPrimaryKey(tagOwner, janMedia.Id, tatooine), version: 5},
			expectTagIndexes: []tagIndexItem{tagIndexItemOf(janMedia, tatooine, 7)},
			wantErr:          assert.NoError,
		},
		{
			name:             "it should succeed when there is no sibling",
			before:           nil,
			args:             args{siblingKey: TagPrimaryKey(tagOwner, janMedia.Id, tatooine), version: 5},
			expectTagIndexes: nil,
			wantErr:          assert.NoError,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			dyn := dyn.Subtest(t)
			require.NoError(t, dyn.WithDbContent(dyn.Ctx, tt.before))
			r := &Repository{client: dyn.Client, table: dyn.Table}

			err := r.deleteIndexSibling(context.Background(), tt.args.siblingKey, tt.args.version)
			tt.wantErr(t, err)

			assert.Equal(t, tt.expectTagIndexes, tagIndexItems(t, dyn))
		})
	}
}
