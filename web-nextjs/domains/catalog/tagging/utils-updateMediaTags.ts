import {CatalogViewerState, MediaId, MediaTagInfo, Owner} from "../language";

export interface MediaTagPayload {
    owner: Owner
    mediaId: MediaId
    tag: string
}

export function updateMediaTags(current: CatalogViewerState, owner: Owner, mediaId: MediaId, update: (tags: string[]) => string[]): CatalogViewerState["medias"] {
    return current.medias.map(day => ({
        ...day,
        medias: day.medias.map(media => media.id === mediaId && media.albumId.owner === owner ? {...media, tags: update(media.tags)} : media),
    }));
}

export function addTag(tags: string[], tag: string): string[] {
    return tags.includes(tag) ? tags : [...tags, tag];
}

export function removeTag(tags: string[], tag: string): string[] {
    return tags.filter(t => t !== tag);
}

export function clearMediaTagSearch({tagging: {mediaTagInfo}}: CatalogViewerState, mediaId: MediaId): MediaTagInfo | undefined {
    return mediaTagInfo?.mediaId === mediaId ? {mediaId, search: ""} : mediaTagInfo;
}
