'use client';

import {useEffect, useMemo, useReducer} from 'react';
import {notFound, useParams, useRouter} from 'next/navigation';
import {Box} from '@mui/material';
import {catalogReducer, catalogThunks, CatalogViewerState, Media} from '@/domains/catalog';
import {CatalogViewerPageSelection, catalogViewerPageSelector} from '@/domains/catalog/navigation/selector-catalog-viewer-page';
import {albumUrl} from '@/domains/catalog/navigation/album-url';
import {createDialogSelector} from '@/domains/catalog/album-create';
import {deleteDialogSelector} from '@/domains/catalog/album-delete/selector-deleteDialogSelector';
import {editDatesDialogSelector} from '@/domains/catalog/album-edit-dates/selector-editDatesDialogSelector';
import {editNameDialogSelector} from '@/domains/catalog/album-edit-name/selector-editNameDialogSelector';
import {sharingDialogSelector} from '@/domains/catalog/sharing/selector-sharingDialogSelector';
import {selectTagPickerDialog} from '@/domains/catalog/tagging-mode';
import {newClientAdapterFactory} from '@/domains/catalog/adapters/client-adapter-factory';
import {useSessionAwareThunks} from '@/libs/security/client';
import {ErrorMessage} from '@/components/ErrorMessage';
import {MediaGrid} from '@/components/MediaGrid';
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
import {TagPickerDialog} from '../TagPickerDialog';
import {useTaggingShortcuts} from './useTaggingShortcuts';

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
    useTaggingShortcuts(selection.taggingMode, thunks.toggleTaggingMode, thunks.exitTaggingMode);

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

    const firstMediaHref = selection.firstMediaHref;

    return (
        <>
            <AlbumPageContentView
                {...selection}
                onPlay={firstMediaHref ? () => router.push(firstMediaHref) : undefined}
                onShare={() => displayedAlbumId && thunks.openSharingModal(displayedAlbumId)}
                onRename={thunks.openEditNameDialog}
                onEditDates={thunks.openEditDatesDialog}
                onDelete={thunks.openDeleteAlbumDialog}
                onCreateAlbum={thunks.openCreateDialog}
                onSetFavorite={thunks.setFavorite}
                onToggleTaggingMode={thunks.toggleTaggingMode}
                onExitTaggingMode={thunks.exitTaggingMode}
                onActivateTag={thunks.activateTag}
                onOpenTagPicker={thunks.openTagPicker}
                onToggleActiveTag={thunks.toggleActiveTag}
                onRemoveTag={thunks.removeTag}
                onToggleTag={thunks.toggleMediaTag}
                onOpenTagPickerForMedia={thunks.openTagPickerForMedia}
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
            <TagPickerDialog
                {...selectTagPickerDialog(state)}
                onClose={thunks.closeTagPicker}
                onInputChange={thunks.changeTagPickerInput}
                onPick={thunks.pickTag}
            />
        </>
    );
}

export interface AlbumPageContentViewProps extends CatalogViewerPageSelection {
    onPlay: (() => void) | undefined;
    onShare: () => void;
    onRename: () => void;
    onEditDates: () => void;
    onDelete: () => void;
    onCreateAlbum: () => void;
    onSetFavorite: (media: Media, favorite: boolean) => void;
    onToggleTaggingMode: () => void;
    onExitTaggingMode: () => void;
    onActivateTag: (tag: string) => void;
    onOpenTagPicker: () => void;
    onToggleActiveTag: (media: Media) => void;
    onRemoveTag: (media: Media, tag: string) => void;
    onToggleTag: (media: Media, tag: string) => void;
    onOpenTagPickerForMedia: (media: Media) => void;
}

export function AlbumPageContentView({
                                         railAlbums,
                                         displayedAlbum,
                                         medias,
                                         firstMediaHref,
                                         previousAlbum,
                                         nextAlbum,
                                         error,
                                         displayedAlbumIsOwned,
                                         taggingMode,
                                         activeTag,
                                         suggestedTags,
                                         onPlay,
                                         onShare,
                                         onRename,
                                         onEditDates,
                                         onDelete,
                                         onCreateAlbum,
                                         onSetFavorite,
                                         onToggleTaggingMode,
                                         onExitTaggingMode,
                                         onActivateTag,
                                         onOpenTagPicker,
                                         onToggleActiveTag,
                                         onRemoveTag,
                                         onToggleTag,
                                         onOpenTagPickerForMedia,
                                     }: AlbumPageContentViewProps) {
    if (error) {
        return <ErrorMessage error={error} title="Failed to load the album"/>;
    }

    return (
        <Box sx={{display: 'flex', alignItems: 'flex-start', mx: {xs: -2, sm: -3, md: -4}, mt: {xs: -2, sm: -3, md: -4}}}>
            <AlbumRail albums={railAlbums} displayedAlbumId={displayedAlbum?.albumId}/>

            <Box sx={{flex: 1, minWidth: 0}}>
                <AlbumHeader
                    album={displayedAlbum}
                    isOwner={displayedAlbumIsOwned}
                    playHref={firstMediaHref}
                    taggingMode={taggingMode}
                    onToggleTaggingMode={onToggleTaggingMode}
                    onShare={onShare}
                    onRename={onRename}
                    onEditDates={onEditDates}
                    onDelete={onDelete}
                    onCreateAlbum={onCreateAlbum}
                />

                {taggingMode === 'active' && (
                    <TaggingBanner
                        activeTag={activeTag}
                        suggestedTags={suggestedTags}
                        onActivateTag={onActivateTag}
                        onOpenTagPicker={onOpenTagPicker}
                        onExit={onExitTaggingMode}
                    />
                )}

                {medias.length === 0 || !displayedAlbum ? (
                    <NoMedia nextAlbum={nextAlbum} previousAlbum={previousAlbum}/>
                ) : (
                    <>
                        <MediaGrid
                            medias={medias}
                            onSetFavorite={onSetFavorite}
                            tagging={{
                                taggingMode,
                                activeTag,
                                suggestedTags,
                                onToggleActiveTag,
                                onRemoveTag,
                                onToggleTag,
                                onOpenTagPicker: onOpenTagPickerForMedia,
                            }}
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
                taggingMode={taggingMode}
                onPlay={onPlay}
                onToggleTaggingMode={onToggleTaggingMode}
                onShare={onShare}
                onRename={onRename}
                onEditDates={onEditDates}
                onDelete={onDelete}
                onCreateAlbum={onCreateAlbum}
            />
        </Box>
    );
}
