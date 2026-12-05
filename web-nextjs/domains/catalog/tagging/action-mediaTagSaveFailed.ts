import {createAction} from "@/libs/daction";
import {CatalogViewerState} from "../language";
import {addTag, MediaTagPayload, removeTag, updateMediaTags} from "./utils-updateMediaTags";

interface MediaTagSaveFailedPayload extends MediaTagPayload {
    tagged: boolean
}

export const mediaTagSaveFailed = createAction<CatalogViewerState, MediaTagSaveFailedPayload>(
    "mediaTagSaveFailed",
    (current: CatalogViewerState, {owner, mediaId, tag, tagged}: MediaTagSaveFailedPayload): CatalogViewerState => ({
        ...current,
        medias: updateMediaTags(current, owner, mediaId, tags => tagged ? removeTag(tags, tag) : addTag(tags, tag)),
        tagging: {
            ...current.tagging,
            failure: tagged ? `"${tag}" could not be added to the photo.` : `"${tag}" could not be removed from the photo.`,
        },
    })
);

export type MediaTagSaveFailed = ReturnType<typeof mediaTagSaveFailed>;
