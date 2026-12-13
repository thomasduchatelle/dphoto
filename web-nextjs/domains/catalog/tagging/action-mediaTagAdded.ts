import {createGenericAction} from "@/libs/daction";
import {TaggableMediasState, withRecentTag} from "../language";
import {addTag, MediaTagPayload, updateMediaTags} from "./utils-updateMediaTags";

export const mediaTagAdded = createGenericAction<TaggableMediasState, MediaTagPayload>(
    "mediaTagAdded",
    (current, {owner, mediaId, tag}) => ({
        ...current,
        medias: updateMediaTags(current, owner, mediaId, tags => addTag(tags, tag)),
        tagging: {
            ...current.tagging,
            ownerTags: current.tagging.ownerTags && addTag(current.tagging.ownerTags, tag),
            recentTags: withRecentTag(current.tagging.recentTags, tag),
        },
    })
);
