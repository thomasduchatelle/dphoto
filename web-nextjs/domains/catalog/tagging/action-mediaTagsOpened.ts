import {createAction} from "@/libs/daction";
import {CatalogViewerState, MediaId} from "../language";

interface MediaTagsOpenedPayload {
    mediaId: MediaId
    ownerTags?: string[]
}

export const mediaTagsOpened = createAction<CatalogViewerState, MediaTagsOpenedPayload>(
    "mediaTagsOpened",
    (current: CatalogViewerState, {mediaId, ownerTags}: MediaTagsOpenedPayload): CatalogViewerState => ({
        ...current,
        tagging: {
            ...current.tagging,
            ownerTags: ownerTags ?? current.tagging.ownerTags,
            mediaTagInfo: {mediaId, search: ""},
        },
    })
);

export type MediaTagsOpened = ReturnType<typeof mediaTagsOpened>;
