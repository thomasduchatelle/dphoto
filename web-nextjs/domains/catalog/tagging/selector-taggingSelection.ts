import {
    CatalogViewerState,
    MAX_RECOMMENDED_TAGS,
    MIN_SUGGESTED_TAGS_FOR_A_MEDIA,
    normaliseTag,
    parseTag,
    RecommendedTag,
    TaggingSelection,
    TaggingState,
    TagSearch,
} from "../language";
import {selectTaggedMedia} from "./selector-taggedMedia";

export const selectTagging = (state: CatalogViewerState, displayedAlbumIsOwned: boolean): TaggingSelection => {
    if (!displayedAlbumIsOwned) {
        return {taggingMode: 'disabled'};
    }

    const {taggingMode, mediaTagInfo, failure} = state.tagging;
    const activeTag = taggingMode?.activeTag;
    const media = selectTaggedMedia(state);
    return {
        taggingMode: taggingMode ? 'active' : 'available',
        activeTag,
        taggingModeBar: taggingMode && tagSearchOf(state.tagging, taggingMode, activeTag ? [activeTag] : [], 0),
        taggingMedia: mediaTagInfo && media && {media, ...tagSearchOf(state.tagging, mediaTagInfo, media.tags, MIN_SUGGESTED_TAGS_FOR_A_MEDIA)},
        failure,
    };
};

function tagSearchOf(
    {ownerTags = [], recentTags}: TaggingState,
    {search, error}: { search: string, error?: string },
    enabledTags: string[],
    minSuggestions: number,
): TagSearch {
    const filter = normaliseTag(search);
    const matching: RecommendedTag[] = [...new Set([...enabledTags, ...recentTags, ...ownerTags])]
        .filter(tag => enabledTags.includes(tag) || parseTag(tag).tag === tag)
        .filter(tag => tag.includes(filter))
        .map(tag => ({tag, enabled: enabledTags.includes(tag)}));

    return {
        search,
        error,
        completion: filter ? matching.find(({enabled}) => !enabled)?.tag : undefined,
        recommendations: matching.slice(0, Math.max(MAX_RECOMMENDED_TAGS, enabledTags.length + minSuggestions)),
    };
}
