'use client';

import {useMemo, useReducer, useState} from 'react';
import {Box, Drawer, IconButton, Tooltip, Typography} from '@mui/material';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import {Media, MediaId} from '@/domains/catalog/language';
import {FullScreenMediaViewerSelection} from '@/domains/catalog/navigation/selector-fullScreenMediaViewer';
import {tagPageReducer, TagPageSelection, tagPageSelector, tagPageThunks, TagPageState} from '@/domains/catalog/tags';
import type {TaggingHandlers} from '@/domains/catalog/thunks';
import {newClientAdapterFactory} from '@/domains/catalog/adapters/client-adapter-factory';
import {useSessionAwareThunks} from '@/libs/security/client';
import {MediaGrid} from '@/components/MediaGrid';
import {FullScreenMediaViewer} from '@/components/FullScreenMediaViewer';
import {PageMessage} from '@/components/PageMessage';
import {TaggingBanner} from '@/components/TaggingBanner';
import {TaggingFailureSnackbar} from '@/components/TaggingFailureSnackbar';
import {TaggingModeButton} from '@/components/TaggingModeButton';
import {TagSwitcher} from './TagSwitcher';
import {useMediaViewer} from '../../../_components/useMediaViewer';
import {useTaggingShortcuts} from '../../../_components/useTaggingShortcuts';

export interface TagsPageContentProps {
    initialState: TagPageState;
}

export function TagsPageContent({initialState}: TagsPageContentProps) {
    const [state, dispatch] = useReducer(tagPageReducer, initialState);
    const adapter = useMemo(() => newClientAdapterFactory(), []);
    const thunks = useSessionAwareThunks(tagPageThunks, {dispatch, adapter}, state);
    const selection = tagPageSelector(state);
    const {viewer, openMedia, closeMedia, showMedia} = useMediaViewer(selection.medias);
    useTaggingShortcuts(selection.tagging, thunks.toggleTaggingMode, thunks.exitTaggingMode);

    return (
        <TagsPageContentView
            {...selection}
            viewer={viewer}
            onOpenMedia={(media) => openMedia(media.id)}
            onCloseMedia={closeMedia}
            onShowMedia={showMedia}
            onSetFavorite={thunks.setFavorite}
            taggingHandlers={thunks}
        />
    );
}

export interface TagsPageContentViewProps extends TagPageSelection {
    viewer: FullScreenMediaViewerSelection | undefined;
    onOpenMedia: (media: Media) => void;
    onCloseMedia: () => void;
    onShowMedia: (mediaId: MediaId) => void;
    onSetFavorite: (media: Media, favorite: boolean) => void;
    taggingHandlers: TaggingHandlers;
}

export function TagsPageContentView({
                                        favorites,
                                        selectedTag,
                                        tagGroups,
                                        medias,
                                        tagging,
                                        viewer,
                                        onOpenMedia,
                                        onCloseMedia,
                                        onShowMedia,
                                        onSetFavorite,
                                        taggingHandlers,
                                    }: TagsPageContentViewProps) {
    const [drawerOpen, setDrawerOpen] = useState(false);
    const hasTags = tagGroups.length > 0;
    const pageTagging = viewer ? {...tagging, taggingMedia: undefined, failure: undefined} : tagging;

    return (
        <Box sx={{display: 'grid', gridTemplateColumns: {xs: '1fr', md: hasTags ? '240px 1fr' : '1fr'}, gap: 4, alignItems: 'start'}}>
            {hasTags && (
                <Box sx={{
                    display: {xs: 'none', md: 'block'},
                    position: 'sticky',
                    top: 88,
                    maxHeight: 'calc(100vh - 112px)',
                    overflowY: 'auto',
                    pr: 2,
                    borderRight: '1px solid rgba(255, 255, 255, 0.1)',
                }}>
                    <TagSwitcher favorites={favorites} tagGroups={tagGroups}/>
                </Box>
            )}

            <Box sx={{minWidth: 0}}>
                <Box sx={{display: 'flex', alignItems: 'center', gap: 2, mb: 3}}>
                    <Typography variant="h1" sx={{display: 'flex', alignItems: 'center', gap: 1, flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere'}}>
                        {selectedTag ? (
                            <>
                                <LocalOfferOutlinedIcon sx={{fontSize: '0.9em'}}/>
                                <span>
                                    <Box component="span" sx={{opacity: 0.6}}>{selectedTag.namespace}:</Box>
                                    {selectedTag.value}
                                </span>
                            </>
                        ) : (
                            <>
                                <StarOutlineIcon sx={{fontSize: '0.9em'}}/>
                                Favorites
                            </>
                        )}
                    </Typography>
                    <Box sx={{display: {xs: 'none', lg: 'flex'}, flexShrink: 0}}>
                        <TaggingModeButton taggingMode={tagging.taggingMode} onToggleTaggingMode={taggingHandlers.toggleTaggingMode}/>
                    </Box>
                    {hasTags && (
                        <Tooltip title="Tags">
                            <IconButton
                                color='secondary'
                                aria-label="Tags"
                                onClick={() => setDrawerOpen(true)}
                                sx={{display: {xs: 'inline-flex', md: 'none'}, flexShrink: 0}}
                            >
                                <LocalOfferOutlinedIcon/>
                            </IconButton>
                        </Tooltip>
                    )}
                </Box>

                {tagging.taggingModeBar && (
                    <TaggingBanner taggingModeBar={tagging.taggingModeBar} taggingHandlers={taggingHandlers}/>
                )}

                {medias.length > 0 ? (
                    <MediaGrid
                        medias={medias}
                        onOpen={onOpenMedia}
                        onSetFavorite={onSetFavorite}
                        tagging={pageTagging}
                        taggingHandlers={taggingHandlers}
                    />
                ) : selectedTag ? (
                    <PageMessage
                        icon={<LocalOfferOutlinedIcon/>}
                        title="No Media"
                        message={`No media carries the tag ${selectedTag.namespace}:${selectedTag.value}.`}
                    />
                ) : (
                    <PageMessage
                        icon={<StarOutlineIcon/>}
                        title="No Favorites"
                        message="Like medias with their star to see them gathered here."
                    />
                )}
            </Box>

            <Drawer anchor="left" open={drawerOpen} onClose={() => setDrawerOpen(false)} slotProps={{paper: {sx: {width: 280, p: 2}}}}>
                <TagSwitcher favorites={favorites} tagGroups={tagGroups} onNavigate={() => setDrawerOpen(false)}/>
            </Drawer>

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
            <TaggingFailureSnackbar failure={pageTagging.failure} onDismiss={taggingHandlers.dismissTaggingFailure}/>
        </Box>
    );
}
