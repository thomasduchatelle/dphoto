import {createAction} from "@/libs/daction";
import {CatalogViewerState, withRecentTag} from "../language";
import {clearMediaTagSearch, MediaTagPayload, removeTag, updateMediaTags} from "./utils-updateMediaTags";

export const mediaTagRemoved = createAction<CatalogViewerState, MediaTagPayload>(
    "mediaTagRemoved",
    (current: CatalogViewerState, {owner, mediaId, tag}: MediaTagPayload): CatalogViewerState => ({
        ...current,
        medias: updateMediaTags(current, owner, mediaId, tags => removeTag(tags, tag)),
        tagging: {
            ...current.tagging,
            recentTags: withRecentTag(current.tagging.recentTags, tag),
            mediaTagInfo: clearMediaTagSearch(current, mediaId),
        },
    })
);

export type MediaTagRemoved = ReturnType<typeof mediaTagRemoved>;
