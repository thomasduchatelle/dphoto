import {
    CatalogViewerState,
    MAX_RECOMMENDED_TAGS,
    MIN_SUGGESTED_TAGS_FOR_A_MEDIA,
    parseTag,
    TagCandidates,
    TaggingSelection,
    TaggingState,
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
        taggingModeBar: taggingMode && tagCandidatesOf(state.tagging, activeTag ? [activeTag] : [], 0),
        taggingMedia: mediaTagInfo && media && {media, ...tagCandidatesOf(state.tagging, media.tags, MIN_SUGGESTED_TAGS_FOR_A_MEDIA)},
        failure,
    };
};

function tagCandidatesOf({ownerTags = [], recentTags}: TaggingState, enabledTags: string[], minSuggestions: number): TagCandidates {
    return {
        tags: [...new Set([...enabledTags, ...recentTags, ...ownerTags])]
            .filter(tag => enabledTags.includes(tag) || parseTag(tag).tag === tag)
            .map(tag => ({tag, enabled: enabledTags.includes(tag)})),
        maxRecommendations: Math.max(MAX_RECOMMENDED_TAGS, enabledTags.length + minSuggestions),
    };
}
