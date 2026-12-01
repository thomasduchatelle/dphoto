package cmd

import (
	"context"
	"fmt"

	"github.com/logrusorgru/aurora/v3"
	"github.com/pkg/errors"
	log "github.com/sirupsen/logrus"
	"github.com/spf13/cobra"
	"github.com/thomasduchatelle/dphoto/cmd/dphoto/cmd/download"
	"github.com/thomasduchatelle/dphoto/internal/printer"
	"github.com/thomasduchatelle/dphoto/pkg/archive"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/pkgfactory"
)

var downloadArgs = struct {
	tag string
	to  string
}{}

var downloadCmd = &cobra.Command{
	Use:   "download --tag <namespace:value> --to <directory>",
	Short: "Download the originals of the medias carrying a tag",
	Long: `Download the original files of every media carrying the tag, across all albums, into the target directory.

Medias already present in the target directory, with the expected size, are not downloaded again. Favorites belong to the users of the web
application: they cannot be downloaded from the command line.`,
	Args: cobra.NoArgs,
	Run: func(cmd *cobra.Command, args []string) {
		ctx := context.Background()
		factory.InitArchive(ctx)

		downloadByTag := &download.DownloadByTag{
			MediasByTagFinder: pkgfactory.CatalogMediaQueries(ctx),
			OriginalReader:    archive.GetMediaOriginal,
			Listener:          new(downloadProgress),
		}
		report, err := downloadByTag.Download(ctx, ownermodel.Owner(Owner), downloadArgs.tag, downloadArgs.to)
		if errors.Is(err, catalog.TagWithoutNamespaceError) {
			printer.FatalWithMessageIfError(err, 1, "Tags must have a namespace (e.g. people:luke) ; favorites belong to users and cannot be downloaded from the command line.")
		}
		printer.FatalWithMessageIfError(err, 1, "Medias tagged %s couldn't be downloaded", downloadArgs.tag)

		printDownloadSummary(report)
	},
}

type downloadProgress struct {
	total     int
	processed int
}

func (p *downloadProgress) OnMediasFound(count int) {
	p.total = count
	if count > 0 {
		printer.Info("%d medias tagged %s found, downloading them into %s", count, aurora.Cyan(downloadArgs.tag), aurora.Cyan(downloadArgs.to))
	}
}

func (p *downloadProgress) OnMediaProcessed(result download.MediaResult) {
	p.processed++
	progress := fmt.Sprintf("[%d/%d]", p.processed, p.total)

	switch result.Status {
	case download.StatusDownloaded:
		fmt.Printf("%s %s %s\n", progress, aurora.Green("downloaded"), result.Filename)
	case download.StatusSkipped:
		fmt.Printf("%s %s %s\n", progress, aurora.Yellow("already present"), result.Filename)
	case download.StatusFailed:
		fmt.Printf("%s %s %s: %s\n", progress, aurora.Red("failed"), result.Filename, result.Err)
		log.WithError(result.Err).WithField("MediaId", result.MediaId).Errorf("failed to download %s", result.Filename)
	}
}

func printDownloadSummary(report download.Report) {
	if len(report) == 0 {
		printer.Success("No media tagged %s.", aurora.Cyan(downloadArgs.tag))
		return
	}

	printer.Success("\nDownload of the medias tagged %s complete: %d downloaded, %d already present, %d failed.",
		aurora.Cyan(downloadArgs.tag), report.Count(download.StatusDownloaded), report.Count(download.StatusSkipped), report.Count(download.StatusFailed))

	failures := report.Failures()
	if len(failures) == 0 {
		return
	}

	printer.ErrorText("%d medias couldn't be downloaded:", len(failures))
	for _, failure := range failures {
		fmt.Printf("  - %s (media %s): %s\n", failure.Filename, failure.MediaId, failure.Err)
	}
	log.Exit(2)
}

func init() {
	rootCmd.AddCommand(downloadCmd)

	downloadCmd.Flags().StringVarP(&downloadArgs.tag, "tag", "t", "", "tag of the medias to download, with its namespace (e.g. people:luke)")
	downloadCmd.Flags().StringVar(&downloadArgs.to, "to", "", "directory where the originals are downloaded (created if missing)")
	_ = downloadCmd.MarkFlagRequired("tag")
	_ = downloadCmd.MarkFlagRequired("to")
}
