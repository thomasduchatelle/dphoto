import {createGenericAction} from "@/libs/daction";
import {TaggableMediasState, withRecentTag} from "../language";
import {MediaTagPayload, removeTag, updateMediaTags} from "./utils-updateMediaTags";

export const mediaTagRemoved = createGenericAction<TaggableMediasState, MediaTagPayload>(
    "mediaTagRemoved",
    (current, {owner, mediaId, tag}) => ({
        ...current,
        medias: updateMediaTags(current, owner, mediaId, tags => removeTag(tags, tag)),
        tagging: {
            ...current.tagging,
            recentTags: withRecentTag(current.tagging.recentTags, tag),
        },
    })
);
