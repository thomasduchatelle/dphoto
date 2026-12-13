package cmd

import (
	"bufio"
	"context"
	"fmt"
	"os"
	"strings"

	"github.com/pkg/errors"
	"github.com/spf13/cobra"
	"github.com/thomasduchatelle/dphoto/internal/printer"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/pkgfactory"
)

var tagCmd = &cobra.Command{
	Use:     "tag",
	Aliases: []string{"tags"},
	Short:   "Organise the tags of your medias",
	Long:    `List the tags carried by your medias, rename them, or delete them.`,
	Args:    cobra.NoArgs,
	Run: func(cmd *cobra.Command, args []string) {
		ctx := context.Background()

		tags, err := pkgfactory.TagServiceCase(ctx).ListTags(ctx, ownermodel.Owner(Owner))
		printer.FatalWithMessageIfError(err, 1, "Tags couldn't be listed")

		if len(tags) == 0 {
			printer.Info("No media is tagged.")
			return
		}
		for _, tag := range tags {
			fmt.Println(tag)
		}
	},
}

func parseTagArg(raw string) catalog.Tag {
	tag, err := catalog.NewTag(raw)
	if errors.Is(err, catalog.TagWithoutNamespaceError) {
		printer.FatalWithMessageIfError(err, 1, "Tags must have a namespace (e.g. people:luke) ; favorites belong to users and cannot be managed from the command line.")
	}
	printer.FatalWithMessageIfError(err, 1, "%s is not a valid tag", raw)
	return tag
}

func countMediasTagged(ctx context.Context, tag catalog.Tag) int {
	medias, err := pkgfactory.CatalogMediaQueries(ctx).ListMediasByTag(ctx, ownermodel.Owner(Owner), tag)
	printer.FatalWithMessageIfError(err, 1, "Medias tagged %s couldn't be counted", tag)
	return len(medias)
}

func confirm(question string) bool {
	fmt.Printf("%s [y/N] ", question)
	answer, _ := bufio.NewReader(os.Stdin).ReadString('\n')
	answer = strings.ToLower(strings.TrimSpace(answer))
	return answer == "y" || answer == "yes"
}

func init() {
	rootCmd.AddCommand(tagCmd)
}
