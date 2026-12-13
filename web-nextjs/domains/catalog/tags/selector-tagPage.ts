import {MediaWithinADay, TaggingSelection} from "../language";
import {selectTagging} from "../tagging/selector-taggingSelection";
import {FAVORITE_TAG, TagPageState} from "./language";

export interface TagName {
    namespace: string
    value: string
}

export interface TagOption {
    tag: string
    value: string
    href: string
    selected: boolean
}

export interface TagGroup {
    namespace: string
    tags: TagOption[]
}

export interface TagPageSelection {
    favorites: { href: string, selected: boolean }
    selectedTag?: TagName
    tagGroups: TagGroup[]
    medias: MediaWithinADay[]
    tagging: TaggingSelection
}

export function tagPageUrl(tag: string): string {
    return tag === FAVORITE_TAG ? "/tags" : `/tags?tag=${tag}`;
}

function splitTag(tag: string): TagName {
    const separator = tag.indexOf(":");
    return separator < 0 ? {namespace: "", value: tag} : {namespace: tag.substring(0, separator), value: tag.substring(separator + 1)};
}

export const tagPageSelector = (state: TagPageState): TagPageSelection => {
    const {selectedTag, medias, tagging: {ownerTags = []}} = state;
    return {
        favorites: {href: tagPageUrl(FAVORITE_TAG), selected: selectedTag === FAVORITE_TAG},
        selectedTag: selectedTag === FAVORITE_TAG ? undefined : splitTag(selectedTag),
        tagGroups: ownerTags.reduce((groups: TagGroup[], tag) => {
            const {namespace, value} = splitTag(tag);
            const option: TagOption = {tag, value, href: tagPageUrl(tag), selected: tag === selectedTag};
            const last = groups[groups.length - 1];
            return last?.namespace === namespace
                ? [...groups.slice(0, -1), {...last, tags: [...last.tags, option]}]
                : [...groups, {namespace, tags: [option]}];
        }, []),
        medias,
        tagging: selectTagging(state, medias.some(day => day.medias.some(media => media.owned))),
    };
};
