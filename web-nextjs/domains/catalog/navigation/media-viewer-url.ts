import {MediaId} from "../language";

const MEDIA_PARAM = "media";
const SLIDESHOW_PARAM = "play";

export interface OpenedMedia {
    mediaId: MediaId
    slideshow: boolean
}

export function openedMediaOf(searchParams: URLSearchParams): OpenedMedia | undefined {
    const mediaId = searchParams.get(MEDIA_PARAM);
    return mediaId ? {mediaId, slideshow: searchParams.has(SLIDESHOW_PARAM)} : undefined;
}

export function withOpenedMedia(url: string, {mediaId, slideshow}: OpenedMedia): string {
    return rewriteSearch(url, params => {
        params.set(MEDIA_PARAM, mediaId);
        return slideshow ? SLIDESHOW_PARAM : undefined;
    });
}

export function withoutOpenedMedia(url: string): string {
    return rewriteSearch(url, params => {
        params.delete(MEDIA_PARAM);
        return undefined;
    });
}

function rewriteSearch(url: string, rewrite: (params: URLSearchParams) => string | undefined): string {
    const {pathname, searchParams} = new URL(url, "http://localhost");
    searchParams.delete(SLIDESHOW_PARAM);
    const flag = rewrite(searchParams);
    const query = [searchParams.toString(), flag].filter(Boolean).join("&");
    return query ? `${pathname}?${query}` : pathname;
}
