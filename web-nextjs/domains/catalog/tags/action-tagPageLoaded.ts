import {createAction} from "@/libs/daction";
import {Media} from "../language";
import {groupByDay} from "../navigation/group-by-day";
import {TagPageState} from "./language";

interface TagPageLoadedPayload {
    selectedTag: string
    ownerTags?: string[]
    medias: Media[]
}

export const tagPageLoaded = createAction<TagPageState, TagPageLoadedPayload>(
    "tagPageLoaded",
    (current: TagPageState, {selectedTag, ownerTags, medias}: TagPageLoadedPayload): TagPageState => ({
        ...current,
        selectedTag,
        medias: groupByDay(medias, "newest-first"),
        tagging: {...current.tagging, ownerTags},
        error: undefined,
    })
);

export type TagPageLoaded = ReturnType<typeof tagPageLoaded>;
