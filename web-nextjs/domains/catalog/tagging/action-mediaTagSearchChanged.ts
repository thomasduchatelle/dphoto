import {createAction} from "@/libs/daction";
import {CatalogViewerState} from "../language";

export const mediaTagSearchChanged = createAction<CatalogViewerState, string>(
    "mediaTagSearchChanged",
    (current: CatalogViewerState, search: string): CatalogViewerState => {
        if (!current.tagging.mediaTagInfo) {
            return current;
        }
        return {
            ...current,
            tagging: {...current.tagging, mediaTagInfo: {...current.tagging.mediaTagInfo, search, error: undefined}},
        };
    }
);

export type MediaTagSearchChanged = ReturnType<typeof mediaTagSearchChanged>;
