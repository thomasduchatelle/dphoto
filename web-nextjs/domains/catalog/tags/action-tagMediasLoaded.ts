import {createAction} from "@/libs/daction";
import {Media} from "../language";
import {groupByDay} from "../navigation/group-by-day";
import {TagPageState} from "./language";

interface TagMediasLoadedPayload {
    medias: Media[]
}

export const tagMediasLoaded = createAction<TagPageState, TagMediasLoadedPayload>(
    "tagMediasLoaded",
    (current: TagPageState, {medias}: TagMediasLoadedPayload): TagPageState => ({
        ...current,
        medias: groupByDay(medias),
        error: undefined,
    })
);

export type TagMediasLoaded = ReturnType<typeof tagMediasLoaded>;
