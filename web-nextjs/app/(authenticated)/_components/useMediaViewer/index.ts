'use client';

import {useMemo} from 'react';
import {useSearchParams} from 'next/navigation';
import {MediaId, MediaWithinADay} from '@/domains/catalog/language';
import {openedMediaOf} from '@/domains/catalog/navigation/media-viewer-url';
import {FullScreenMediaViewerSelection, selectFullScreenMediaViewer} from '@/domains/catalog/navigation/selector-fullScreenMediaViewer';
import {closeMediaViewer, openMediaViewer, showMediaInViewer} from './media-viewer-history';

export interface MediaViewer {
    viewer: FullScreenMediaViewerSelection | undefined;
    openMedia: (mediaId: MediaId, slideshow?: boolean) => void;
    closeMedia: () => void;
    showMedia: (mediaId: MediaId) => void;
}

export function useMediaViewer(medias: MediaWithinADay[]): MediaViewer {
    const opened = openedMediaOf(useSearchParams());
    const mediaId = opened?.mediaId;
    const slideshow = opened?.slideshow ?? false;
    const viewer = useMemo(
        () => mediaId ? selectFullScreenMediaViewer(medias, {mediaId, slideshow}) : undefined,
        [medias, mediaId, slideshow],
    );

    return {viewer, openMedia: openMediaViewer, closeMedia: closeMediaViewer, showMedia: showMediaInViewer};
}
