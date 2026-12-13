import {createGenericAction} from "@/libs/daction";
import {MediaId, TaggableMediasState} from "../language";

export interface MediaTagsOpenedPayload {
    mediaId: MediaId
    ownerTags?: string[]
}

export const mediaTagsOpened = createGenericAction<TaggableMediasState, MediaTagsOpenedPayload>(
    "mediaTagsOpened",
    (current, {mediaId, ownerTags}) => ({
        ...current,
        tagging: {
            ...current.tagging,
            ownerTags: ownerTags ?? current.tagging.ownerTags,
            mediaTagInfo: {mediaId},
        },
    })
);
