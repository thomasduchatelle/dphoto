'use client';

import {useEffect, useMemo, useReducer} from 'react';
import {notFound, useParams, useRouter} from 'next/navigation';
import {Alert, Box, Snackbar} from '@mui/material';
import {catalogReducer, catalogThunks, CatalogViewerState, Media, MediaId, TaggingHandlers} from '@/domains/catalog';
import {CatalogViewerPageSelection, catalogViewerPageSelector} from '@/domains/catalog/navigation/selector-catalog-viewer-page';
import {albumUrl} from '@/domains/catalog/navigation/album-url';
import {FullScreenMediaViewerSelection} from '@/domains/catalog/navigation/selector-fullScreenMediaViewer';
import {createDialogSelector} from '@/domains/catalog/album-create';
import {deleteDialogSelector} from '@/domains/catalog/album-delete/selector-deleteDialogSelector';
import {editDatesDialogSelector} from '@/domains/catalog/album-edit-dates/selector-editDatesDialogSelector';
import {editNameDialogSelector} from '@/domains/catalog/album-edit-name/selector-editNameDialogSelector';
import {sharingDialogSelector} from '@/domains/catalog/sharing/selector-sharingDialogSelector';
import {newClientAdapterFactory} from '@/domains/catalog/adapters/client-adapter-factory';
import {useSessionAwareThunks} from '@/libs/security/client';
import {ErrorMessage} from '@/components/ErrorMessage';
import {MediaGrid} from '@/components/MediaGrid';
import {FullScreenMediaViewer} from '@/components/FullScreenMediaViewer';
import {AlbumHeader} from '../AlbumHeader';
import {AlbumRail} from '../AlbumRail';
import {NeighbourAlbumLink} from '../NeighbourAlbumLink';
import {PreviousAlbumBanner} from '../PreviousAlbumBanner';
import {AlbumActionsFab} from '../AlbumActionsFab';
import {NoMedia} from '../NoMedia';
import {CreateAlbumModal} from '../../../../../_components/CreateAlbumModal';
import {DeleteAlbumModal} from '@/components/DeleteAlbumModal';
import {EditDatesModal} from '../EditDatesModal';
import {EditNameDialog} from '../EditNameDialog';
import {ShareAlbumModal} from '@/components/ShareAlbumModal';
import {TaggingBanner} from '../TaggingBanner';
import {useTaggingShortcuts} from './useTaggingShortcuts';
import {useMediaViewer} from '../../../../../_components/useMediaViewer';

export interface AlbumPageContentProps {
    initialState: CatalogViewerState;
}

export function AlbumPageContent({initialState}: AlbumPageContentProps) {
    const [state, dispatch] = useReducer(catalogReducer, initialState);
    const router = useRouter();
    const params = useParams<{ ownerId: string; albumId: string }>();

    const adapter = useMemo(() => newClientAdapterFactory(), []);
    const thunks = useSessionAwareThunks(catalogThunks, {dispatch, adapter}, state);

    const selection = catalogViewerPageSelector(state);
    const {viewer, openMedia, closeMedia, showMedia} = useMediaViewer(selection.medias);
    useTaggingShortcuts(selection.tagging, thunks.toggleTaggingMode, thunks.exitTaggingMode);

    const displayedAlbumId = selection.displayedAlbum?.albumId;
    const routeAlbumId = {owner: decodeURIComponent(params.ownerId), folderName: decodeURIComponent(params.albumId)};
    useEffect(() => {
        if (displayedAlbumId && (displayedAlbumId.owner !== routeAlbumId.owner || displayedAlbumId.folderName !== routeAlbumId.folderName)) {
            router.replace(albumUrl(displayedAlbumId));
        }
    }, [displayedAlbumId, routeAlbumId.owner, routeAlbumId.folderName, router]);

    if (!selection.error && selection.albumNotFound) {
        notFound();
    }

    return (
        <>
            <AlbumPageContentView
                {...selection}
                viewer={viewer}
                onOpenMedia={(media) => openMedia(media.id)}
                onCloseMedia={closeMedia}
                onShowMedia={showMedia}
                onPlay={(mediaId) => openMedia(mediaId, true)}
                onShare={() => displayedAlbumId && thunks.openSharingModal(displayedAlbumId)}
                onRename={thunks.openEditNameDialog}
                onEditDates={thunks.openEditDatesDialog}
                onDelete={thunks.openDeleteAlbumDialog}
                onCreateAlbum={thunks.openCreateDialog}
                onSetFavorite={thunks.setFavorite}
                taggingHandlers={thunks}
            />

            <CreateAlbumModal
                {...createDialogSelector(state)}
                onClose={thunks.closeCreateDialog}
                onSubmit={thunks.submitCreateAlbum}
                onNameChange={thunks.changeAlbumName}
                onFolderNameChange={thunks.changeFolderName}
                onWithCustomFolderNameChange={thunks.changeFolderNameEnabled}
                onStartsAtStartOfTheDayChange={thunks.updateCreateDialogStartsAtStartOfTheDay}
                onEndsAtEndOfTheDayChange={thunks.updateCreateDialogEndsAtEndOfTheDay}
                onStartDateChange={thunks.updateCreateDialogStartDate}
                onEndDateChange={thunks.updateCreateDialogEndDate}
            />
            <ShareAlbumModal
                {...sharingDialogSelector(state)}
                onClose={thunks.closeSharingModal}
                onGrant={thunks.grantAlbumAccess}
                onRevoke={thunks.revokeAlbumAccess}
            />
            <DeleteAlbumModal
                {...deleteDialogSelector(state)}
                onClose={thunks.closeDeleteAlbumDialog}
                onDelete={thunks.deleteAlbum}
            />
            <EditDatesModal
                {...editDatesDialogSelector(state)}
                onClose={thunks.closeEditDatesDialog}
                onSave={thunks.updateAlbumDates}
                onStartDateChange={thunks.updateEditDatesDialogStartDate}
                onEndDateChange={thunks.updateEditDatesDialogEndDate}
                onStartAtDayStartChange={thunks.updateEditDatesDialogStartAtDayStart}
                onEndAtDayEndChange={thunks.updateEditDatesDialogEndAtDayEnd}
            />
            <EditNameDialog
                {...editNameDialogSelector(state)}
                onClose={thunks.closeEditNameDialog}
                onSave={thunks.saveAlbumName}
                onAlbumNameChange={thunks.changeAlbumName}
                onFolderNameEnabledChange={thunks.changeFolderNameEnabled}
                onFolderNameChange={thunks.changeFolderName}
            />
        </>
    );
}

export interface AlbumPageContentViewProps extends CatalogViewerPageSelection {
    viewer: FullScreenMediaViewerSelection | undefined;
    onOpenMedia: (media: Media) => void;
    onCloseMedia: () => void;
    onShowMedia: (mediaId: MediaId) => void;
    onPlay: (mediaId: MediaId) => void;
    onShare: () => void;
    onRename: () => void;
    onEditDates: () => void;
    onDelete: () => void;
    onCreateAlbum: () => void;
    onSetFavorite: (media: Media, favorite: boolean) => void;
    taggingHandlers: TaggingHandlers;
}

export function AlbumPageContentView({
                                         railAlbums,
                                         displayedAlbum,
                                         medias,
                                         firstMediaId,
                                         previousAlbum,
                                         nextAlbum,
                                         error,
                                         displayedAlbumIsOwned,
                                         tagging,
                                         viewer,
                                         onOpenMedia,
                                         onCloseMedia,
                                         onShowMedia,
                                         onPlay,
                                         onShare,
                                         onRename,
                                         onEditDates,
                                         onDelete,
                                         onCreateAlbum,
                                         onSetFavorite,
                                         taggingHandlers,
                                     }: AlbumPageContentViewProps) {
    if (error) {
        return <ErrorMessage error={error} title="Failed to load the album"/>;
    }

    const pageTagging = viewer ? {...tagging, taggingMedia: undefined, failure: undefined} : tagging;
    const play = firstMediaId ? () => onPlay(firstMediaId) : undefined;

    return (
        <Box sx={{display: 'flex', alignItems: 'flex-start', mx: {xs: -2, sm: -3, md: -4}, mt: {xs: -2, sm: -3, md: -4}}}>
            <AlbumRail albums={railAlbums} displayedAlbumId={displayedAlbum?.albumId}/>

            <Box sx={{flex: 1, minWidth: 0}}>
                <AlbumHeader
                    album={displayedAlbum}
                    isOwner={displayedAlbumIsOwned}
                    onPlay={play}
                    taggingMode={tagging.taggingMode}
                    onToggleTaggingMode={taggingHandlers.toggleTaggingMode}
                    onShare={onShare}
                    onRename={onRename}
                    onEditDates={onEditDates}
                    onDelete={onDelete}
                    onCreateAlbum={onCreateAlbum}
                />

                {tagging.taggingModeBar && (
                    <TaggingBanner taggingModeBar={tagging.taggingModeBar} taggingHandlers={taggingHandlers}/>
                )}

                {medias.length === 0 || !displayedAlbum ? (
                    <NoMedia nextAlbum={nextAlbum} previousAlbum={previousAlbum}/>
                ) : (
                    <>
                        <MediaGrid
                            medias={medias}
                            onOpen={onOpenMedia}
                            onSetFavorite={onSetFavorite}
                            tagging={pageTagging}
                            taggingHandlers={taggingHandlers}
                        />
                        {nextAlbum && (
                            <Box
                                sx={{
                                    display: {xs: 'block', lg: 'none'},
                                    px: 1.5,
                                    pt: 2,
                                    pb: 10,
                                    borderTop: '1px solid rgba(255,255,255,0.07)',
                                }}
                            >
                                <NeighbourAlbumLink album={nextAlbum} direction="next"/>
                            </Box>
                        )}
                    </>
                )}
            </Box>

            <PreviousAlbumBanner album={previousAlbum}/>
            <AlbumActionsFab
                isOwner={displayedAlbumIsOwned}
                onPlay={play}
                onShare={onShare}
                onRename={onRename}
                onEditDates={onEditDates}
                onDelete={onDelete}
                onCreateAlbum={onCreateAlbum}
            />
            {viewer && (
                <FullScreenMediaViewer
                    medias={viewer.medias}
                    displayedIndex={viewer.displayedIndex}
                    slideshow={viewer.slideshow}
                    onClose={onCloseMedia}
                    onNavigate={onShowMedia}
                    onSetFavorite={onSetFavorite}
                    tagging={tagging}
                    taggingHandlers={taggingHandlers}
                />
            )}
            <Snackbar
                open={Boolean(pageTagging.failure)}
                autoHideDuration={6000}
                anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
                onClose={(_, reason) => reason !== 'clickaway' && taggingHandlers.dismissTaggingFailure()}
            >
                <Alert severity="error" variant="filled" onClose={taggingHandlers.dismissTaggingFailure} sx={{width: '100%'}}>
                    {pageTagging.failure}
                </Alert>
            </Snackbar>
        </Box>
    );
}
