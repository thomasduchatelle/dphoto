import {createAction} from "@/libs/daction";
import {TagPageState} from "./language";

interface TagPageLoadFailedPayload {
    error: Error
}

export const tagPageLoadFailed = createAction<TagPageState, TagPageLoadFailedPayload>(
    "tagPageLoadFailed",
    (current: TagPageState, {error}: TagPageLoadFailedPayload): TagPageState => ({
        ...current,
        medias: [],
        error,
    })
);

export type TagPageLoadFailed = ReturnType<typeof tagPageLoadFailed>;
