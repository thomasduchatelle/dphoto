package cmd

import (
	"context"
	"fmt"
	"path/filepath"

	"github.com/logrusorgru/aurora/v3"
	"github.com/pkg/errors"
	log "github.com/sirupsen/logrus"
	"github.com/spf13/cobra"
	"github.com/thomasduchatelle/dphoto/cmd/dphoto/cmd/download"
	"github.com/thomasduchatelle/dphoto/cmd/dphoto/cmd/ui"
	"github.com/thomasduchatelle/dphoto/internal/printer"
	"github.com/thomasduchatelle/dphoto/pkg/archive"
	"github.com/thomasduchatelle/dphoto/pkg/backup"
	"github.com/thomasduchatelle/dphoto/pkg/backupadapters/analysers"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/ownermodel"
	"github.com/thomasduchatelle/dphoto/pkg/pkgfactory"
)

var downloadArgs = struct {
	tag           string
	to            string
	deleteOrphans bool
	ignoreOrphans bool
}{}

var downloadCmd = &cobra.Command{
	Use:   "download --to <directory> [--tag <namespace:value>] [--delete-orphans|--ignore-orphans]",
	Short: "Download the originals of the tagged medias",
	Long: `Download the original files of every tagged media, across all albums, into the folder <namespace>/<value> of each tag under the target
directory. --tag restricts the download to a single tag, and to its folder.

The medias already present at their path, with the right signature, are not downloaded again ; a media present elsewhere in the
directory is copied rather than downloaded.

The photos and videos found in the directory (or in the folder of the tag) which are not expected are orphans: their deletion is
proposed once the download is complete. Use --delete-orphans or --ignore-orphans to run without asking.

Favorites belong to the users of the web application: they cannot be downloaded from the command line.`,
	Args: cobra.NoArgs,
	Run: func(cmd *cobra.Command, args []string) {
		ctx := context.Background()
		factory.InitArchive(ctx)

		progress := new(downloadProgress)
		tagsDownload := &download.TagsDownload{
			MediaFinder: &download.MediaFinder{TaggedMediaQueries: pkgfactory.CatalogMediaQueries(ctx)},
			LocalScanner: &download.LocalScanner{
				Analyser: newLocalAnalyser(),
				Listener: progress,
			},
			MediaDownloader: &download.MediaDownloader{OriginalReader: archive.GetMediaOriginal, Listener: progress},
			Housekeeper:     &download.Housekeeper{Listener: progress},
			ConfirmDeletion: confirmOrphansDeletion,
			Listener:        progress,
		}
		report, err := tagsDownload.Download(ctx, download.Request{
			Owner:     ownermodel.Owner(Owner),
			TargetDir: downloadArgs.to,
			RawTag:    downloadArgs.tag,
		})
		if errors.Is(err, catalog.TagWithoutNamespaceError) {
			printer.FatalWithMessageIfError(err, 1, "Tags must have a namespace (e.g. people:luke) ; favorites belong to users and cannot be downloaded from the command line.")
		}
		printer.FatalWithMessageIfError(err, 1, "Tagged medias couldn't be downloaded")

		printDownloadSummary(report)
	},
}

// newLocalAnalyser is the analyser of the backup, with its cache: only the new and modified files are read again.
func newLocalAnalyser() backup.Analyser {
	var analyser backup.Analyser = &backup.AnalyserFromMediaDetails{DetailsReaders: analysers.ListDetailReaders()}
	if decorator := addCacheAnalysis(true); decorator != nil {
		analyser = decorator.Decorate(analyser)
	}
	return analyser
}

func confirmOrphansDeletion(orphans []string) bool {
	if downloadArgs.deleteOrphans || downloadArgs.ignoreOrphans {
		return downloadArgs.deleteOrphans
	}

	fmt.Printf("\n%d files are no longer tagged:\n", len(orphans))
	for _, orphan := range orphans {
		fmt.Printf("  - %s\n", filepath.Join(downloadArgs.to, orphan))
	}
	confirmed, _ := ui.NewSimpleForm().ReadBool(fmt.Sprintf("Delete these %d files?", len(orphans)), "y/N")
	return confirmed
}

type downloadProgress struct {
	total     int
	processed int
}

func (p *downloadProgress) OnMediasFound(mediaCount, fileCount int) {
	p.total = fileCount
	printer.Info("%d tagged medias found, scanning %s for the %d files expected...", mediaCount, aurora.Cyan(downloadArgs.to), fileCount)
}

func (p *downloadProgress) OnLocalFileIgnored(path string, err error) {
	fmt.Printf("%s %s: %s\n", aurora.Yellow("ignored"), path, err)
}

func (p *downloadProgress) OnLocalFilesScanned(count int) {
	printer.Info("%d media files already present", count)
}

func (p *downloadProgress) OnMediaProcessed(result download.MediaResult) {
	p.processed++
	progress := fmt.Sprintf("[%d/%d]", p.processed, p.total)

	switch result.Status {
	case download.StatusDownloaded:
		fmt.Printf("%s %s %s\n", progress, aurora.Green("downloaded"), result.Path)
	case download.StatusCopied:
		fmt.Printf("%s %s %s\n", progress, aurora.Green("copied"), result.Path)
	case download.StatusSkipped:
		fmt.Printf("%s %s %s\n", progress, aurora.Yellow("already present"), result.Path)
	case download.StatusFailed:
		fmt.Printf("%s %s %s: %s\n", progress, aurora.Red("failed"), result.Path, result.Err)
		log.WithError(result.Err).WithField("MediaId", result.MediaId).Errorf("failed to download %s", result.Path)
	}
}

func (p *downloadProgress) OnOrphanDeleted(path string) {
	fmt.Printf("%s %s\n", aurora.Magenta("deleted"), path)
}

func printDownloadSummary(report download.Report) {
	printer.Success("\nDownload of the tagged medias complete: %d downloaded, %d copied, %d already present, %d failed ; %d orphans, %d deleted.",
		report.Count(download.StatusDownloaded), report.Count(download.StatusCopied), report.Count(download.StatusSkipped), report.Count(download.StatusFailed),
		len(report.Orphans), len(report.Deleted))

	failures := report.Failures()
	if len(failures) == 0 {
		return
	}

	printer.ErrorText("%d medias couldn't be downloaded:", len(failures))
	for _, failure := range failures {
		fmt.Printf("  - %s (media %s): %s\n", failure.Path, failure.MediaId, failure.Err)
	}
	log.Exit(2)
}

func init() {
	rootCmd.AddCommand(downloadCmd)

	downloadCmd.Flags().StringVarP(&downloadArgs.tag, "tag", "t", "", "(optional) only download the medias carrying this tag, with its namespace (e.g. people:luke)")
	downloadCmd.Flags().StringVar(&downloadArgs.to, "to", "", "directory where the originals are downloaded, in a <namespace>/<value> folder per tag (created if missing)")
	downloadCmd.Flags().BoolVar(&downloadArgs.deleteOrphans, "delete-orphans", false, "delete the photos and videos no longer tagged without asking")
	downloadCmd.Flags().BoolVar(&downloadArgs.ignoreOrphans, "ignore-orphans", false, "keep the photos and videos no longer tagged without asking")
	_ = downloadCmd.MarkFlagRequired("to")
	downloadCmd.MarkFlagsMutuallyExclusive("delete-orphans", "ignore-orphans")
}
