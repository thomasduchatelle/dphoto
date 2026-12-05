import {createAction} from "@/libs/daction";
import {CatalogViewerState} from "../language";

export const mediaTagSearchRejected = createAction<CatalogViewerState, string>(
    "mediaTagSearchRejected",
    (current: CatalogViewerState, error: string): CatalogViewerState => {
        if (!current.tagging.mediaTagInfo) {
            return current;
        }
        return {
            ...current,
            tagging: {...current.tagging, mediaTagInfo: {...current.tagging.mediaTagInfo, error}},
        };
    }
);

export type MediaTagSearchRejected = ReturnType<typeof mediaTagSearchRejected>;
