'use client';

import {useMemo, useReducer, useState} from 'react';
import {Box, Button, Drawer, Typography} from '@mui/material';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import StarOutlineIcon from '@mui/icons-material/StarOutline';
import {Media, MediaId} from '@/domains/catalog/language';
import {FullScreenMediaViewerSelection} from '@/domains/catalog/navigation/selector-fullScreenMediaViewer';
import {tagPageReducer, TagPageSelection, tagPageSelector, tagPageThunks, TagPageState} from '@/domains/catalog/tags';
import {newClientAdapterFactory} from '@/domains/catalog/adapters/client-adapter-factory';
import {useSessionAwareThunks} from '@/libs/security/client';
import {MediaGrid} from '@/components/MediaGrid';
import {FullScreenMediaViewer} from '@/components/FullScreenMediaViewer';
import {PageMessage} from '@/components/PageMessage';
import {TagSwitcher} from './TagSwitcher';
import {useMediaViewer} from '../../../_components/useMediaViewer';

export interface TagsPageContentProps {
    initialState: TagPageState;
}

export function TagsPageContent({initialState}: TagsPageContentProps) {
    const [state, dispatch] = useReducer(tagPageReducer, initialState);
    const adapter = useMemo(() => newClientAdapterFactory(), []);
    const thunks = useSessionAwareThunks(tagPageThunks, {dispatch, adapter}, state);
    const selection = tagPageSelector(state);
    const {viewer, openMedia, closeMedia, showMedia} = useMediaViewer(selection.medias);

    return (
        <TagsPageContentView
            {...selection}
            viewer={viewer}
            onOpenMedia={(media) => openMedia(media.id)}
            onCloseMedia={closeMedia}
            onShowMedia={showMedia}
            onSetFavorite={thunks.setFavorite}
        />
    );
}

export interface TagsPageContentViewProps extends TagPageSelection {
    viewer: FullScreenMediaViewerSelection | undefined;
    onOpenMedia: (media: Media) => void;
    onCloseMedia: () => void;
    onShowMedia: (mediaId: MediaId) => void;
    onSetFavorite: (media: Media, favorite: boolean) => void;
}

export function TagsPageContentView({favorites, selectedTag, tagGroups, medias, viewer, onOpenMedia, onCloseMedia, onShowMedia, onSetFavorite}: TagsPageContentViewProps) {
    const [drawerOpen, setDrawerOpen] = useState(false);
    const hasTags = tagGroups.length > 0;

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
                    {hasTags && (
                        <Button
                            variant="outlined"
                            startIcon={<LocalOfferOutlinedIcon/>}
                            onClick={() => setDrawerOpen(true)}
                            sx={{display: {xs: 'inline-flex', md: 'none'}, flexShrink: 0, textTransform: 'none', color: 'text.primary', borderColor: 'rgba(255, 255, 255, 0.2)'}}
                        >
                            Tags
                        </Button>
                    )}
                </Box>

                {medias.length > 0 ? (
                    <MediaGrid medias={medias} onOpen={onOpenMedia} onSetFavorite={onSetFavorite}/>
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
                />
            )}
        </Box>
    );
}
