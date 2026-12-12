import {MediaId} from '@/domains/catalog/language';
import {openedMediaOf, withOpenedMedia, withoutOpenedMedia} from '@/domains/catalog/navigation/media-viewer-url';

const OPENED_FROM_THE_PAGE = 'mediaViewerOpenedFromThePage';

function currentUrl(): string {
    return `${window.location.pathname}${window.location.search}`;
}

function openedFromThePage(): boolean {
    return Boolean(window.history.state?.[OPENED_FROM_THE_PAGE]);
}

export function openMediaViewer(mediaId: MediaId, slideshow: boolean = false): void {
    if (openedFromThePage()) {
        return;
    }
    window.history.pushState({[OPENED_FROM_THE_PAGE]: true}, '', withOpenedMedia(currentUrl(), {mediaId, slideshow}));
}

export function showMediaInViewer(mediaId: MediaId): void {
    const slideshow = openedMediaOf(new URLSearchParams(window.location.search))?.slideshow ?? false;
    window.history.replaceState(window.history.state, '', withOpenedMedia(currentUrl(), {mediaId, slideshow}));
}

export function closeMediaViewer(): void {
    if (openedFromThePage()) {
        window.history.back();
    } else {
        window.history.replaceState(null, '', withoutOpenedMedia(currentUrl()));
    }
}
