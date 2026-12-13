package cmd

import (
	"context"
	"fmt"

	"github.com/logrusorgru/aurora/v3"
	"github.com/spf13/cobra"
	"github.com/thomasduchatelle/dphoto/internal/printer"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/pkgfactory"
)

var tagRenameArgs = struct {
	yes bool
}{}

var tagRenameCmd = &cobra.Command{
	Use:     "rename <namespace:value> <new namespace:value> [--yes]",
	Aliases: []string{"mv"},
	Short:   "Rename a tag on every media carrying it",
	Long: `Replace the tag by the new one on every media carrying it, across all albums. When the new tag is already used, both tags are merged.

The number of medias affected is displayed and must be confirmed before any change is made. If the rename is interrupted, run it again to complete it.`,
	Args: cobra.ExactArgs(2),
	Run: func(cmd *cobra.Command, args []string) {
		ctx := context.Background()

		from := parseTagArg(args[0])
		to := parseTagArg(args[1])
		if from == to {
			printer.FatalWithMessageIfError(catalog.RenameTagToItselfError, 1, "%s and %s are the same tag once normalised", args[0], args[1])
		}

		count := countMediasTagged(ctx, from)
		if count > 0 {
			if existing := countMediasTagged(ctx, to); existing > 0 {
				printer.Info("%s is already carried by %d medias: both tags will be merged.", aurora.Cyan(to), existing)
			}
			if !tagRenameArgs.yes && !confirm(fmt.Sprintf("Rename %s to %s on %d medias?", aurora.Cyan(from), aurora.Cyan(to), count)) {
				printer.Info("Rename cancelled, nothing has been changed.")
				return
			}
		}

		renamed, err := pkgfactory.TagServiceCase(ctx).RenameTag(ctx, ownermodel.Owner(Owner), from, to)
		printer.FatalWithMessageIfError(err, 1, "%d medias renamed, others failed: run the command again to complete the rename", renamed)

		if renamed == 0 {
			printer.Success("No media tagged %s.", aurora.Cyan(from))
			return
		}
		printer.Success("%s renamed to %s on %d medias.", aurora.Cyan(from), aurora.Cyan(to), renamed)
	},
}

func init() {
	tagCmd.AddCommand(tagRenameCmd)

	tagRenameCmd.Flags().BoolVarP(&tagRenameArgs.yes, "yes", "y", false, "rename without asking for confirmation")
}
