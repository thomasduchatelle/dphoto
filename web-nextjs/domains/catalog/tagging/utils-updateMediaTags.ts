import {MediaId, MediaWithinADay, Owner, TaggableMediasState} from "../language";

export interface MediaTagPayload {
    owner: Owner
    mediaId: MediaId
    tag: string
}

export function updateMediaTags(current: TaggableMediasState, owner: Owner, mediaId: MediaId, update: (tags: string[]) => string[]): MediaWithinADay[] {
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
