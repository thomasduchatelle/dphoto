package cmd

import (
	"context"
	"fmt"

	"github.com/logrusorgru/aurora/v3"
	"github.com/spf13/cobra"
	"github.com/thomasduchatelle/dphoto/internal/printer"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/pkgfactory"
)

var tagDeleteArgs = struct {
	yes bool
}{}

var tagDeleteCmd = &cobra.Command{
	Use:     "delete <namespace:value> [--yes]",
	Aliases: []string{"rm"},
	Short:   "Remove a tag from every media carrying it",
	Long: `Remove the tag from every media carrying it, across all albums. The medias themselves are not deleted.

The number of medias affected is displayed and must be confirmed before any change is made.`,
	Args: cobra.ExactArgs(1),
	Run: func(cmd *cobra.Command, args []string) {
		ctx := context.Background()

		tag := parseTagArg(args[0])

		count := countMediasTagged(ctx, tag)
		if count > 0 && !tagDeleteArgs.yes && !confirm(fmt.Sprintf("Remove %s from %d medias?", aurora.Cyan(tag), count)) {
			printer.Info("Deletion cancelled, nothing has been changed.")
			return
		}

		deleted, err := pkgfactory.TagServiceCase(ctx).DeleteTag(ctx, ownermodel.Owner(Owner), tag)
		printer.FatalWithMessageIfError(err, 1, "%s removed from %d medias, others failed: run the command again to complete the deletion", tag, deleted)

		if deleted == 0 {
			printer.Success("No media tagged %s.", aurora.Cyan(tag))
			return
		}
		printer.Success("%s removed from %d medias.", aurora.Cyan(tag), deleted)
	},
}

func init() {
	tagCmd.AddCommand(tagDeleteCmd)

	tagDeleteCmd.Flags().BoolVarP(&tagDeleteArgs.yes, "yes", "y", false, "delete without asking for confirmation")
}
