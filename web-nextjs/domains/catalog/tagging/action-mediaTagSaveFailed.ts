import {createGenericAction} from "@/libs/daction";
import {TaggableMediasState} from "../language";
import {addTag, MediaTagPayload, removeTag, updateMediaTags} from "./utils-updateMediaTags";

export interface MediaTagSaveFailedPayload extends MediaTagPayload {
    tagged: boolean
}

export const mediaTagSaveFailed = createGenericAction<TaggableMediasState, MediaTagSaveFailedPayload>(
    "mediaTagSaveFailed",
    (current, {owner, mediaId, tag, tagged}) => ({
        ...current,
        medias: updateMediaTags(current, owner, mediaId, tags => tagged ? removeTag(tags, tag) : addTag(tags, tag)),
        tagging: {
            ...current.tagging,
            failure: tagged ? `"${tag}" could not be added to the photo.` : `"${tag}" could not be removed from the photo.`,
        },
    })
);
