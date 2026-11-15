import {createAction} from "@/libs/daction";
import {TagPageState} from "./language";

interface TagMediasLoadFailedPayload {
    error: Error
}

export const tagMediasLoadFailed = createAction<TagPageState, TagMediasLoadFailedPayload>(
    "tagMediasLoadFailed",
    (current: TagPageState, {error}: TagMediasLoadFailedPayload): TagPageState => ({
        ...current,
        medias: [],
        error,
    })
);

export type TagMediasLoadFailed = ReturnType<typeof tagMediasLoadFailed>;
