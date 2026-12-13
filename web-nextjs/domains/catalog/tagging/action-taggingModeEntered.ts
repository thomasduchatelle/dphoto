import {createGenericAction} from "@/libs/daction";
import {TaggableMediasState} from "../language";

export interface TaggingModeEnteredPayload {
    ownerTags?: string[]
}

export const taggingModeEntered = createGenericAction<TaggableMediasState, TaggingModeEnteredPayload>(
    "taggingModeEntered",
    (current, {ownerTags}) => ({
        ...current,
        tagging: {
            ...current.tagging,
            ownerTags: ownerTags ?? current.tagging.ownerTags,
            taggingMode: {},
        },
    })
);
