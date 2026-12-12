'use client';

import {useEffect, useMemo, useRef, useState} from 'react';
import Lightbox, {Slide, stopNavigationEventsPropagation, useLightboxState} from 'yet-another-react-lightbox';
import Counter from 'yet-another-react-lightbox/plugins/counter';
import Download from 'yet-another-react-lightbox/plugins/download';
import Slideshow from 'yet-another-react-lightbox/plugins/slideshow';
import Video from 'yet-another-react-lightbox/plugins/video';
import Zoom from 'yet-another-react-lightbox/plugins/zoom';
import 'yet-another-react-lightbox/styles.css';
import 'yet-another-react-lightbox/plugins/counter.css';
import {Alert, Box, IconButton, Snackbar} from '@mui/material';
import {Theme, ThemeProvider} from '@mui/material/styles';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import {Media, MediaType, TaggingSelection} from '@/domains/catalog/language';
import type {TaggingHandlers} from '@/domains/catalog/thunks';
import {FavoriteStar} from '@/components/FavoriteStar';
import {MediaTagEditor} from '@/components/MediaTagEditor';
import {mediaUrl} from '@/libs/requests/media-url';

export interface FullScreenMediaViewerProps {
    medias: Media[];
    displayedIndex: number;
    slideshow?: boolean;
    onClose: () => void;
    onNavigate: (mediaId: string) => void;
    onSetFavorite: (media: Media, favorite: boolean) => void;
    tagging?: TaggingSelection;
    taggingHandlers?: TaggingHandlers;
}

// Widths requested through the custom image URL (`contentPath?w=<width>`). YARL
// picks the smallest source the viewport needs and upgrades as larger ones
// arrive — so the already-cached thumbnail shows instantly while the full-res
// image loads. The full-res sources also give the Zoom plugin the real image
// to magnify (the plugin stays disabled when no native image slide is rendered).
const FULL_RES_WIDTHS = [1440, 2400] as const;
// Approximate rendered width of the grid thumbnail; only used so the browser
// ranks the thumbnail below the full-res sources in the srcSet.
const THUMBNAIL_WIDTH = 360;

function toSlide(media: Media): Slide {
    const originalUrl = media.contentPath;
    const filename = media.contentPath.split('/').pop() || media.id;
    const download = {url: originalUrl, filename};

    if (media.type === MediaType.VIDEO) {
        return {
            type: 'video',
            poster: media.thumbnailUrl,
            sources: [{src: originalUrl, type: 'video/mp4'}],
            download,
        };
    }

    const srcSet = [
        {src: media.thumbnailUrl, width: THUMBNAIL_WIDTH, height: THUMBNAIL_WIDTH},
        ...FULL_RES_WIDTHS.map(width => ({src: mediaUrl(media.contentPath, width), width, height: width})),
    ];

    return {
        type: 'image',
        src: mediaUrl(media.contentPath, FULL_RES_WIDTHS[FULL_RES_WIDTHS.length - 1]),
        srcSet,
        download,
    };
}

const YARL_PORTAL_Z_INDEX = 9999;

const aboveLightbox = (theme: Theme): Theme => ({
    ...theme,
    zIndex: {
        ...theme.zIndex,
        drawer: YARL_PORTAL_Z_INDEX + 1,
        modal: YARL_PORTAL_Z_INDEX + 1,
        snackbar: YARL_PORTAL_Z_INDEX + 1,
        tooltip: YARL_PORTAL_Z_INDEX + 2,
    },
});

type TagButtonProps = Pick<FullScreenMediaViewerProps, 'medias'> & Required<Pick<FullScreenMediaViewerProps, 'tagging' | 'taggingHandlers'>>;

function TagButton({medias, tagging, taggingHandlers}: TagButtonProps) {
    const {currentIndex} = useLightboxState();
    const [tagIcon, setTagIcon] = useState<HTMLElement | null>(null);
    const closeTagsOnExit = useRef<(() => void) | undefined>(undefined);
    const media = medias[currentIndex];
    const editedTags = media && tagging.taggingMedia?.media.id === media.id ? tagging.taggingMedia : undefined;

    useEffect(() => {
        closeTagsOnExit.current = editedTags ? taggingHandlers.closeMediaTags : undefined;
    });
    useEffect(() => () => closeTagsOnExit.current?.(), []);

    if (!media) {
        return null;
    }

    return (
        <ThemeProvider theme={aboveLightbox}>
            <IconButton
                ref={setTagIcon}
                aria-label="Tag this photo"
                size="large"
                onClick={() => taggingHandlers.openMediaTags(media)}
                sx={{color: 'rgba(255,255,255,0.85)', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.6))', p: 1}}
            >
                {media.tags.length > 0 ? <LocalOfferIcon sx={{fontSize: '1.8rem'}}/> : <LocalOfferOutlinedIcon sx={{fontSize: '1.8rem'}}/>}
            </IconButton>
            <Box component="span" {...stopNavigationEventsPropagation()}>
                {editedTags && (
                    <MediaTagEditor
                        taggingMedia={editedTags}
                        anchorEl={tagIcon}
                        onClose={taggingHandlers.closeMediaTags}
                        onToggleTag={taggingHandlers.toggleMediaTag}
                        onAddTag={taggingHandlers.addMediaTag}
                    />
                )}
                <Snackbar
                    open={Boolean(tagging.failure)}
                    autoHideDuration={6000}
                    anchorOrigin={{vertical: 'bottom', horizontal: 'center'}}
                    onClose={(_, reason) => reason !== 'clickaway' && taggingHandlers.dismissTaggingFailure()}
                >
                    <Alert severity="error" variant="filled" onClose={taggingHandlers.dismissTaggingFailure} sx={{width: '100%'}}>
                        {tagging.failure}
                    </Alert>
                </Snackbar>
            </Box>
        </ThemeProvider>
    );
}

function FavoriteButton({medias, onSetFavorite}: Pick<FullScreenMediaViewerProps, 'medias' | 'onSetFavorite'>) {
    const {currentIndex} = useLightboxState();
    const media = medias[currentIndex];
    if (!media) {
        return null;
    }

    return (
        <ThemeProvider theme={aboveLightbox}>
            <FavoriteStar favorited={media.favorited} favoritedBy={media.favoritedBy} onChange={(favorite) => onSetFavorite(media, favorite)} size="large"/>
        </ThemeProvider>
    );
}

export function FullScreenMediaViewer({medias, displayedIndex, slideshow, tagging, taggingHandlers, onClose, onNavigate, onSetFavorite}: FullScreenMediaViewerProps) {
    const [index, setIndex] = useState(displayedIndex);
    const slides = useMemo(() => medias.map(toSlide), [medias]);
    const canTag = tagging !== undefined && tagging.taggingMode !== 'disabled' && taggingHandlers !== undefined;

    return (
        <Lightbox
            open
            close={onClose}
            index={index}
            slides={slides}
            plugins={[Counter, Download, Slideshow, Video, Zoom]}
            counter={{separator: 'of'}}
            carousel={{finite: true, padding: 0}}
            controller={{closeOnBackdropClick: true}}
            slideshow={{autoplay: slideshow}}
            toolbar={{
                buttons: [
                    ...(canTag ? [<TagButton key="tag" medias={medias} tagging={tagging} taggingHandlers={taggingHandlers}/>] : []),
                    <FavoriteButton key="favorite" medias={medias} onSetFavorite={onSetFavorite}/>,
                    'download',
                    'slideshow',
                    'close',
                ],
            }}
            on={{
                view: ({index: viewedIndex}) => {
                    const media = medias[viewedIndex];
                    if (media && viewedIndex !== index) {
                        setIndex(viewedIndex);
                        onNavigate(media.id);
                        if (tagging?.taggingMedia) {
                            taggingHandlers?.closeMediaTags();
                        }
                    }
                },
            }}
        />
    );
}
