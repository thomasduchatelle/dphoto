import {createAction} from "@/libs/daction";
import {CatalogViewerState} from "../language";
import {TaggableMedia} from "../media-tag";

export const tagPickerOpenedForMedia = createAction<CatalogViewerState, TaggableMedia>(
    "tagPickerOpenedForMedia",
    (current: CatalogViewerState, {albumId: {owner}, id: mediaId}: TaggableMedia): CatalogViewerState => ({
        ...current,
        dialog: {type: "TagPickerDialog", input: "", target: {owner, mediaId}},
    })
);

export type TagPickerOpenedForMedia = ReturnType<typeof tagPickerOpenedForMedia>;
