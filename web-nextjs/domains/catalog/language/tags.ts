import type {Media, MediaId} from "./catalog-state";

export const MAX_RECOMMENDED_TAGS = 10;
export const MIN_SUGGESTED_TAGS_FOR_A_MEDIA = 3;
export const MAX_RECENT_TAGS = 10;

export interface TaggingState {
    ownerTags?: string[] // ownerTags are all the tags of the owner, undefined until loaded when the tagging mode or the tags of a media are opened
    recentTags: string[] // recentTags are the tags added or removed during this page session, most recent first, up to MAX_RECENT_TAGS
    taggingMode?: TaggingModeState // taggingMode is only set while the tagging mode is active
    mediaTagInfo?: MediaTagInfo // mediaTagInfo is only set while the tags of a media are opened (popover or bottom sheet)
    failure?: string // failure is the message shown in a toaster until it is dismissed
}

export interface TaggingModeState {
    search: string
    error?: string
    activeTag?: string // activeTag is toggled on the medias clicked in tagging mode
}

export interface MediaTagInfo {
    mediaId: MediaId
    search: string
    error?: string
}

export type TaggingMode = 'disabled' | 'available' | 'active';

export interface RecommendedTag {
    tag: string
    enabled: boolean // enabled is true for the active tag in tagging mode, and for the tags of the media
}

export interface TagSearch {
    search: string
    error?: string
    completion?: string // completion is the first matching recommendation which is not enabled, picked with Tab
    recommendations: RecommendedTag[]
}

export type TaggingModeBar = TagSearch;

export interface TaggingMedia extends TagSearch {
    media: Media
}

export interface TaggingSelection {
    taggingMode: TaggingMode
    activeTag?: string
    taggingModeBar?: TaggingModeBar
    taggingMedia?: TaggingMedia
    failure?: string
}

export type ParsedTag = { tag: string, error?: never } | { tag?: never, error: string };

export function normaliseTag(raw: string): string {
    return raw.trim().toLowerCase().replace(/\s+/g, "").replace(/[^a-z0-9:._-]+/g, "");
}

export function parseTag(raw: string): ParsedTag {
    const tag = normaliseTag(raw);
    if (!tag) {
        return {error: "Enter a tag"};
    }

    const separator = tag.indexOf(":");
    if (separator <= 0 || separator === tag.length - 1) {
        return {error: "A tag must be in the form namespace:value (e.g. people:luke)"};
    }

    return {tag};
}

export function withRecentTag(recentTags: string[], tag: string): string[] {
    return [tag, ...recentTags.filter(recent => recent !== tag)].slice(0, MAX_RECENT_TAGS);
}
