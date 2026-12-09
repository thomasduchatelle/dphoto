import {createAction} from "@/libs/daction";
import {CatalogViewerState, withRecentTag} from "../language";
import {addTag, clearMediaTagSearch, MediaTagPayload, updateMediaTags} from "./utils-updateMediaTags";

export const mediaTagAdded = createAction<CatalogViewerState, MediaTagPayload>(
    "mediaTagAdded",
    (current: CatalogViewerState, {owner, mediaId, tag}: MediaTagPayload): CatalogViewerState => ({
        ...current,
        medias: updateMediaTags(current, owner, mediaId, tags => addTag(tags, tag)),
        tagging: {
            ...current.tagging,
            ownerTags: current.tagging.ownerTags && addTag(current.tagging.ownerTags, tag),
            recentTags: withRecentTag(current.tagging.recentTags, tag),
            mediaTagInfo: clearMediaTagSearch(current, mediaId),
        },
    })
);

export type MediaTagAdded = ReturnType<typeof mediaTagAdded>;
