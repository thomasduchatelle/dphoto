package pkgfactory

import (
	"context"

	"github.com/thomasduchatelle/dphoto/pkg/awssupport/awsfactory"
	"github.com/thomasduchatelle/dphoto/pkg/catalog"
	"github.com/thomasduchatelle/dphoto/pkg/catalogadapters/catalogarchiveasync"
	"github.com/thomasduchatelle/dphoto/pkg/catalogadapters/catalogarchivesync"
	"github.com/thomasduchatelle/dphoto/pkg/catalogadapters/catalogdynamo"
	"github.com/thomasduchatelle/dphoto/pkg/singletons"
)

type CatalogFactory interface {
	CreateAlbumCase(ctx context.Context) *catalog.CreateAlbum
	CreateAlbumDeleteCase(ctx context.Context) *catalog.DeleteAlbum
	RenameAlbumCase(ctx context.Context) *catalog.RenameAlbum
	AmendAlbumDatesCase(ctx context.Context) *catalog.AmendAlbumDates
}

type ArchiveAdapterForCatalog interface {
	ArchiveTimelineMutationObserver(ctx context.Context) catalog.TimelineMutationObserver
}

func CatalogRepository(ctx context.Context) *catalogdynamo.Repository {
	return singletons.MustSingleton(func() (*catalogdynamo.Repository, error) {
		return catalogdynamo.NewRepository(AWSFactory(ctx).GetDynamoDBClient(), AWSNames.DynamoDBName()), nil
	})
}

type SyncArchiveAdapterForCatalog struct{}

func (s *SyncArchiveAdapterForCatalog) ArchiveTimelineMutationObserver(ctx context.Context) catalog.TimelineMutationObserver {
	factory.InitArchive(ctx)
	return singletons.MustSingleton(func() (*catalogarchivesync.ArchiveSyncRelocator, error) {
		return new(catalogarchivesync.ArchiveSyncRelocator), nil
	})
}

type ASyncArchiveAdapterForCatalog struct {
	AWSFactory      awsfactory.AWSFactory
	AWSAdapterNames AWSAdapterNames
}

func (s *ASyncArchiveAdapterForCatalog) ArchiveTimelineMutationObserver(ctx context.Context) catalog.TimelineMutationObserver {
	return singletons.MustSingleton(func() (*catalogarchiveasync.ArchiveASyncRelocator, error) {
		return &catalogarchiveasync.ArchiveASyncRelocator{
			SQSClient: s.AWSFactory.GetSQSClient(),
			QueueUrl:  s.AWSAdapterNames.ArchiveRelocateJobsSQSURL(),
		}, nil
	})
}

func AlbumQueries(ctx context.Context) *catalog.AlbumQueries {
	return singletons.MustSingleton(func() (*catalog.AlbumQueries, error) {
		return &catalog.AlbumQueries{
			Repository: CatalogRepository(ctx),
		}, nil
	})
}

func TimelineRepository(ctx context.Context) *catalog.TimelineRepositoryAdapter {
	return singletons.MustSingleton(func() (*catalog.TimelineRepositoryAdapter, error) {
		return &catalog.TimelineRepositoryAdapter{
			TimelinePersistencePort: CatalogRepository(ctx),
		}, nil
	})
}

func InsertMediasCase(ctx context.Context) *catalog.InsertMedias {
	repository := CatalogRepository(ctx)
	return catalog.NewInsertMedias(
		repository,
		CoverServiceCase(ctx),
		AlbumView(ctx),
	)
}

// Catalog exposes the catalog use-case factory built during pkgfactory bootstrap.
// It is the same instance the API lambdas reach through common.Factory, made available so
// tests and tooling can trigger album mutations without duplicating the wiring.
func Catalog() CatalogFactory {
	return factory.SimpleCatalogFactory
}

func CatalogMediaQueries(ctx context.Context) *catalog.MediaQueries {
	return singletons.MustSingleton(func() (*catalog.MediaQueries, error) {
		return &catalog.MediaQueries{
			MediaReadRepository:   CatalogRepository(ctx),
			MediaSearchRepository: CatalogRepository(ctx),
		}, nil
	})
}

func TagServiceCase(ctx context.Context) *catalog.TagService {
	return singletons.MustSingleton(func() (*catalog.TagService, error) {
		repository := CatalogRepository(ctx)
		return catalog.NewTagService(repository, repository), nil
	})
}

func FavoriteServiceCase(ctx context.Context) *catalog.FavoriteService {
	return singletons.MustSingleton(func() (*catalog.FavoriteService, error) {
		return catalog.NewFavoriteService(CatalogRepository(ctx)), nil
	})
}

func CoverServiceCase(ctx context.Context) *catalog.CoverService {
	return singletons.MustSingleton(func() (*catalog.CoverService, error) {
		repository := CatalogRepository(ctx)
		return catalog.NewCoverService(repository, repository), nil
	})
}

func RandomizeAlbumCoversCase(ctx context.Context) *catalog.RandomizeAlbumCovers {
	return catalog.NewRandomizeAlbumCovers(
		CoverServiceCase(ctx),
		CatalogRepository(ctx),
		AlbumView(ctx),
	)
}

type SimpleCatalogFactory struct {
	ArchiveAdapterForCatalog ArchiveAdapterForCatalog
}

func (s *SimpleCatalogFactory) CreateAlbumCase(ctx context.Context) *catalog.CreateAlbum {
	repository := CatalogRepository(ctx)
	return catalog.NewAlbumCreate(
		TimelineRepository(ctx),
		&catalog.TransferMediasFromRepository{TransferMediasRepository: repository},
		CoverServiceCase(ctx),
		&catalog.AlbumCreatedAsTimelineMutation{TimelineMutationObserver: s.ArchiveAdapterForCatalog.ArchiveTimelineMutationObserver(ctx)},
		AlbumView(ctx),
	)
}

func (s *SimpleCatalogFactory) CreateAlbumDeleteCase(ctx context.Context) *catalog.DeleteAlbum {
	repository := CatalogRepository(ctx)
	return catalog.NewDeleteAlbum(
		TimelineRepository(ctx),
		repository,
		&catalog.TransferMediasFromRepository{TransferMediasRepository: repository},
		CoverServiceCase(ctx),
		&catalog.AlbumDeletedAsTimelineMutation{TimelineMutationObserver: s.ArchiveAdapterForCatalog.ArchiveTimelineMutationObserver(ctx)},
		AlbumView(ctx),
	)
}

func (s *SimpleCatalogFactory) RenameAlbumCase(ctx context.Context) *catalog.RenameAlbum {
	repository := CatalogRepository(ctx)
	return catalog.NewRenameAlbum(
		TimelineRepository(ctx),
		&catalog.TransferMediasFromRepository{TransferMediasRepository: repository},
		repository,
		&catalog.AlbumRenamedAsTimelineMutation{TimelineMutationObserver: s.ArchiveAdapterForCatalog.ArchiveTimelineMutationObserver(ctx)},
		AlbumView(ctx),
	)
}

func (s *SimpleCatalogFactory) AmendAlbumDatesCase(ctx context.Context) *catalog.AmendAlbumDates {
	repository := CatalogRepository(ctx)
	return catalog.NewAmendAlbumDates(
		TimelineRepository(ctx),
		repository,
		&catalog.TransferMediasFromRepository{TransferMediasRepository: repository},
		CoverServiceCase(ctx),
		&catalog.AlbumDatesAmendedAsTimelineMutation{TimelineMutationObserver: s.ArchiveAdapterForCatalog.ArchiveTimelineMutationObserver(ctx)},
		AlbumView(ctx),
	)
}
